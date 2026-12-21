import { describe, it, expect } from 'vitest';
import { buildDashboard, plural, summarizeStats, isStaleRunning } from './dashboard.builder';
import type { JobRow, RawDashboard } from './dashboard.types';

const NOW = new Date(2026, 11, 21, 12, 0, 0);
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3600_000);
const BR_A = '11111111-1111-1111-1111-111111111111';
const BR_B = '22222222-2222-2222-2222-222222222222';

function job(p: Partial<JobRow>): JobRow {
  return {
    id: 'j',
    jobType: 'product_import',
    br: null,
    target: null,
    status: 'success',
    startedAt: hoursAgo(3),
    finishedAt: hoursAgo(2.9),
    stats: null,
    error: null,
    ...p,
  };
}

function raw(p: Partial<RawDashboard> = {}): RawDashboard {
  return {
    now: NOW,
    filters: {},
    products: { total: 100, active: 90 },
    positionsByBr: [
      { br: BR_A, total: 200, invalid: 4, unavailable: 6, indexed: 200, lastImported: hoursAgo(3) },
      { br: BR_B, total: 100, invalid: 0, unavailable: 0, indexed: 100, lastImported: hoursAgo(3) },
    ],
    cities: [
      { br: BR_A, name: 'Тюмень', isActive: true },
      { br: BR_B, name: 'Курган', isActive: true },
    ],
    categories: 40,
    attributes: { total: 50, active: 48 },
    siteByBr: [
      { br: BR_A, pages: 14, chunks: 200, fetchedAt: hoursAgo(48) },
      { br: BR_B, pages: 9, chunks: 120, fetchedAt: hoursAgo(48) },
    ],
    requests24h: { total: 200, fallback: 10 },
    jobs: [],
    jobsTotal: 0,
    lastByType: [],
    lastSuccessByType: [],
    recentRuns: [],
    ...p,
  };
}

const kpi = (d: ReturnType<typeof buildDashboard>, key: string) =>
  d.kpis.find((k) => k.key === key)!;

describe('buildDashboard', () => {
  it('sums positions and reports full RAG coverage', () => {
    const d = buildDashboard(raw());
    expect(kpi(d, 'positions').value.replace(/\s/g, '')).toBe('300');
    expect(kpi(d, 'rag').value).toBe('100 %');
    expect(kpi(d, 'rag').tone).toBe('ok');
    expect(d.headline).toBe('Данные загружены, проблем не найдено');
  });

  it('puts missing embeddings in the headline', () => {
    const d = buildDashboard(
      raw({
        positionsByBr: [
          { br: BR_A, total: 200, invalid: 0, unavailable: 0, indexed: 52, lastImported: null },
          { br: BR_B, total: 100, invalid: 0, unavailable: 0, indexed: 100, lastImported: null },
        ],
      }),
    );
    expect(d.headline).toBe('148 позиций в 1 городе без эмбеддингов');
    expect(kpi(d, 'rag').tone).toBe('bad');
    expect(d.cities.find((c) => c.br === BR_A)!.ragPct).toBe(26);
  });

  it('narrows positions, site and city rows to the chosen br', () => {
    const d = buildDashboard(raw({ filters: { br: BR_B } }));
    expect(kpi(d, 'positions').value).toBe('100');
    expect(kpi(d, 'site').value).toBe('9');
    expect(d.cities.map((c) => c.name)).toEqual(['Курган']);
    expect(d.cityOptions).toHaveLength(2);
  });

  it('flags active cities with positions but no site pages', () => {
    const d = buildDashboard(
      raw({ siteByBr: [{ br: BR_A, pages: 14, chunks: 1, fetchedAt: null }] }),
    );
    expect(d.headline).toBe('1 город без базы знаний сайта');
  });

  it('never rounds incomplete coverage up to 100 %', () => {
    const d = buildDashboard(
      raw({
        positionsByBr: [
          {
            br: BR_A,
            total: 20911,
            invalid: 0,
            unavailable: 0,
            indexed: 20905,
            lastImported: null,
          },
        ],
      }),
    );
    expect(kpi(d, 'rag').value).toBe('99,9 %');
    expect(kpi(d, 'rag').tone).toBe('warn');
    expect(d.cities.find((c) => c.br === BR_A)!.ragPct).toBe(99.9);
  });

  it('says the catalog is empty when there are no positions', () => {
    const d = buildDashboard(raw({ positionsByBr: [] }));
    expect(d.headline).toMatch(/не загружен/);
    expect(kpi(d, 'rag').value).toBe('—');
  });

  it('raises an alert when the newest run of a type failed', () => {
    const failed = job({
      id: 'a1',
      jobType: 'attribute_import',
      status: 'failed',
      error: 'timeout',
    });
    const d = buildDashboard(raw({ lastByType: [failed, job({ id: 'p1' })] }));
    expect(d.alerts).toEqual([
      expect.objectContaining({
        jobId: 'a1',
        label: 'Атрибуты',
        status: 'failed',
        error: 'timeout',
      }),
    ]);
    expect(d.freshness.find((f) => f.jobType === 'attribute_import')!.tone).toBe('bad');
    expect(d.headline).toMatch(/с ошибкой/);
  });

  it('treats a run that has been running for over 6 hours as stale', () => {
    const stuck = job({
      id: 's',
      jobType: 'rag_index',
      status: 'running',
      startedAt: hoursAgo(7),
      finishedAt: null,
    });
    const d = buildDashboard(raw({ lastByType: [stuck], jobs: [stuck] }));
    expect(d.alerts[0].status).toBe('stale');
    expect(d.history[0].stale).toBe(true);
    expect(d.history[0].durationMs).toBeNull();
  });

  it('marks freshness stale past the threshold and when catalog changed after indexing', () => {
    const d = buildDashboard(
      raw({
        lastByType: [
          job({ jobType: 'product_import', startedAt: hoursAgo(80) }),
          job({ jobType: 'rag_index', startedAt: hoursAgo(30) }),
        ],
        lastSuccessByType: [
          { jobType: 'product_import', finishedAt: hoursAgo(5) },
          { jobType: 'rag_index', finishedAt: hoursAgo(30) },
        ],
      }),
    );
    const tone = (t: string) => d.freshness.find((f) => f.jobType === t)!.tone;
    expect(tone('rag_index')).toBe('warn');
    expect(tone('site_import')).toBe('muted');
  });

  it('buckets the last 14 days of runs by status', () => {
    const d = buildDashboard(
      raw({
        recentRuns: [
          { startedAt: hoursAgo(1), status: 'success' },
          { startedAt: hoursAgo(2), status: 'failed' },
          { startedAt: hoursAgo(26), status: 'partial_failed' },
          { startedAt: hoursAgo(24 * 30), status: 'success' },
        ],
      }),
    );
    expect(d.chart).toHaveLength(14);
    expect(d.chart[13]).toMatchObject({ label: '21', success: 1, failed: 1 });
    expect(d.chart[12].partial).toBe(1);
  });

  it('maps history rows with city names and stats summary', () => {
    const d = buildDashboard(
      raw({
        jobs: [job({ id: 'h', br: BR_A, target: 'WEB', stats: { imported: 1200, errors: 3 } })],
        jobsTotal: 214,
      }),
    );
    expect(d.history[0]).toMatchObject({ city: 'Тюмень', target: 'WEB', label: 'Товары и цены' });
    expect(d.history[0].summary).toMatch(/^загружено 1.200 · ошибок 3$/);
    expect(d.historyTotal).toBe(214);
  });
});

describe('helpers', () => {
  it('plural picks Russian forms', () => {
    const f: [string, string, string] = ['город', 'города', 'городов'];
    expect([1, 2, 5, 11, 21, 22, 112].map((n) => plural(n, f))).toEqual([
      'город',
      'города',
      'городов',
      'городов',
      'город',
      'города',
      'городов',
    ]);
  });

  it('summarizeStats ignores non-numeric keys', () => {
    expect(summarizeStats({ snapshot: 'x.json', pages: 14, failedPages: [] })).toBe('страниц 14');
    expect(summarizeStats({ imported: 0, errors: 0, cities: 113 })).toBe(
      'загружено 0 · городов 113',
    );
    expect(summarizeStats(null)).toBe('');
  });

  it('isStaleRunning only applies to running rows', () => {
    expect(isStaleRunning({ status: 'failed', startedAt: hoursAgo(10) }, NOW)).toBe(false);
    expect(isStaleRunning({ status: 'running', startedAt: hoursAgo(1) }, NOW)).toBe(false);
  });
});
