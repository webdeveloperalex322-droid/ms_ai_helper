import type { DashboardData, JobRow, Kpi, RawDashboard, Tone } from './dashboard.types';

/** Human names of import_jobs.job_type, in the order the freshness block lists them. */
export const JOB_TYPE_LABELS: Record<string, string> = {
  product_import: 'Товары и цены',
  city_import: 'Города',
  category_import: 'Категории',
  attribute_import: 'Атрибуты',
  rag_index: 'RAG-индексация',
  site_import: 'Страницы сайта',
  nutrition_import: 'Справочник КБЖУ',
};

/** A successful run older than this many days is shown as stale. */
const FRESH_DAYS: Record<string, number> = {
  product_import: 2,
  city_import: 14,
  category_import: 7,
  attribute_import: 7,
  rag_index: 7,
  site_import: 30,
  // The network publishes the document rarely; a year without a reload is worth a look.
  nutrition_import: 365,
};

/** A `running` row older than this is almost certainly a killed process. */
export const STALE_RUNNING_MS = 6 * 60 * 60 * 1000;
const CHART_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Always shown, even when zero; every other counter only when non-zero. */
const MAIN_STATS = new Set(['imported', 'total', 'pages']);
const STAT_LABELS: [string, string][] = [
  ['imported', 'загружено'],
  ['total', 'всего'],
  ['pages', 'страниц'],
  ['processed', 'обработано'],
  ['skipped', 'пропущено'],
  ['inserted', 'новых'],
  ['updated', 'изменено'],
  ['chunksIndexed', 'чанков'],
  ['cities', 'городов'],
  ['errors', 'ошибок'],
  ['failed', 'сбоев'],
  ['chunksFailed', 'сбоев чанков'],
];

const num = (n: number) => n.toLocaleString('ru-RU');
const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);
const pctText = (v: number) => `${v.toLocaleString('ru-RU', { maximumFractionDigits: 1 })} %`;
/** Rounds down to one decimal, so 99.97 % reads 99.9 %, never a false 100 %. */
const floor1 = (v: number) => Math.floor(v * 10) / 10;
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const jobLabel = (type: string) => JOB_TYPE_LABELS[type] ?? type;

export function plural(n: number, forms: [string, string, string]): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

function localDayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** One line of the stats JSON a run left, e.g. «загружено 47 · ошибок 0». */
export function summarizeStats(stats: Record<string, unknown> | null): string {
  if (!stats) return '';
  return STAT_LABELS.filter(
    ([key]) => typeof stats[key] === 'number' && (stats[key] !== 0 || MAIN_STATS.has(key)),
  )
    .map(([key, label]) => `${label} ${num(stats[key] as number)}`)
    .join(' · ');
}

export function isStaleRunning(job: Pick<JobRow, 'status' | 'startedAt'>, now: Date): boolean {
  return job.status === 'running' && now.getTime() - job.startedAt.getTime() > STALE_RUNNING_MS;
}

export function buildDashboard(raw: RawDashboard): DashboardData {
  const { now, filters } = raw;
  const cityName = new Map(raw.cities.map((c) => [c.br, c.name]));
  const nameOf = (br: string | null) => (br ? (cityName.get(br) ?? `${br.slice(0, 8)}…`) : 'Все');
  const inScope = <T extends { br: string }>(rows: T[]) =>
    filters.br ? rows.filter((r) => r.br === filters.br) : rows;

  // --- Positions, RAG and site knowledge, per city and in total ---------------
  const positions = inScope(raw.positionsByBr);
  const site = inScope(raw.siteByBr);
  const sum = (rows: Record<string, any>[], key: string) =>
    rows.reduce((acc, r) => acc + (r[key] as number), 0);

  const posTotal = sum(positions, 'total');
  const invalid = sum(positions, 'invalid');
  const unavailable = sum(positions, 'unavailable');
  const indexed = sum(positions, 'indexed');
  const sitePages = sum(site, 'pages');
  const siteChunks = sum(site, 'chunks');

  const siteByBr = new Map(raw.siteByBr.map((s) => [s.br, s]));
  const posByBr = new Map(raw.positionsByBr.map((p) => [p.br, p]));
  const brs = new Set<string>([
    ...raw.cities.filter((c) => c.isActive).map((c) => c.br),
    ...raw.positionsByBr.map((p) => p.br),
  ]);
  const cities = [...brs]
    .filter((br) => !filters.br || br === filters.br)
    .map((br) => {
      const p = posByBr.get(br);
      return {
        br,
        name: nameOf(br),
        isActive: raw.cities.find((c) => c.br === br)?.isActive ?? true,
        positions: p?.total ?? 0,
        invalid: p?.invalid ?? 0,
        unavailable: p?.unavailable ?? 0,
        ragPct: p && p.total > 0 ? floor1(pct(p.indexed, p.total)) : null,
        sitePages: siteByBr.get(br)?.pages ?? 0,
        lastImported: iso(p?.lastImported),
      };
    })
    // Problem cities first: lowest RAG coverage, then most invalid positions.
    .sort(
      (a, b) =>
        (a.ragPct ?? 101) - (b.ragPct ?? 101) ||
        b.invalid - a.invalid ||
        b.positions - a.positions ||
        a.name.localeCompare(b.name, 'ru'),
    );

  // --- KPI cards -----------------------------------------------------------------
  const ragPct = floor1(pct(indexed, posTotal));
  const fallbackPct = pct(raw.requests24h.fallback, raw.requests24h.total);
  const activeCities = raw.cities.filter((c) => c.isActive).length;
  const cityCountWithSite = site.filter((s) => s.pages > 0).length;

  const kpis: Kpi[] = [
    {
      key: 'products',
      label: 'Товары',
      value: num(raw.products.total),
      note: `${num(raw.products.active)} активных · ${num(raw.products.total - raw.products.active)} скрыто`,
      bar: [{ pct: pct(raw.products.active, raw.products.total), tone: 'info' }],
    },
    {
      key: 'positions',
      label: 'Позиции в городах',
      value: num(posTotal),
      note: `${num(invalid)} невалидных · ${num(unavailable)} нет в наличии`,
      tone: invalid > 0 ? 'warn' : undefined,
      bar: posTotal
        ? [
            { pct: pct(posTotal - invalid - unavailable, posTotal), tone: 'ok' },
            { pct: pct(invalid, posTotal), tone: 'bad' },
            { pct: pct(unavailable, posTotal), tone: 'warn' },
          ]
        : undefined,
    },
    {
      key: 'cities',
      label: 'Города',
      value: num(raw.cities.length),
      note: `${num(activeCities)} активных · ${num(raw.cities.length - activeCities)} отключено`,
      bar: [{ pct: pct(activeCities, raw.cities.length), tone: 'info' }],
    },
    {
      key: 'categories',
      label: 'Категории',
      value: num(raw.categories),
      note: 'активные, без повторов по городам',
    },
    {
      key: 'attributes',
      label: 'Атрибуты товаров',
      value: num(raw.attributes.total),
      note: `${num(raw.attributes.active)} активных`,
    },
    {
      key: 'rag',
      label: 'RAG-покрытие позиций',
      value: posTotal ? pctText(ragPct) : '—',
      note: posTotal ? `${num(indexed)} из ${num(posTotal)} с эмбеддингом` : 'каталог пуст',
      tone: !posTotal ? 'muted' : ragPct >= 100 ? 'ok' : ragPct >= 90 ? 'warn' : 'bad',
      bar: posTotal
        ? [{ pct: ragPct, tone: ragPct >= 100 ? 'ok' : ragPct >= 90 ? 'warn' : 'bad' }]
        : undefined,
    },
    {
      key: 'site',
      label: 'База знаний сайта',
      value: num(sitePages),
      note: `страниц в ${num(cityCountWithSite)} ${plural(cityCountWithSite, ['городе', 'городах', 'городах'])} · ${num(siteChunks)} чанков`,
      tone: sitePages ? undefined : 'warn',
    },
    {
      key: 'requests',
      label: 'Запросы к ассистенту, 24 ч',
      value: num(raw.requests24h.total),
      note: raw.requests24h.total ? `fallback ${pctText(fallbackPct)}` : 'запросов не было',
      tone: fallbackPct > 10 ? 'warn' : undefined,
    },
  ];

  // --- Alerts: the newest run of a type ended badly -----------------------------
  const alerts = raw.lastByType
    .filter((j) => j.status === 'failed' || j.status === 'partial_failed' || isStaleRunning(j, now))
    .map((j) => ({
      jobId: j.id,
      jobType: j.jobType,
      label: jobLabel(j.jobType),
      status: isStaleRunning(j, now) ? 'stale' : j.status,
      startedAt: j.startedAt.toISOString(),
      error: isStaleRunning(j, now)
        ? 'Запуск не завершился: процесс, скорее всего, остановлен'
        : (j.error ?? ''),
    }));

  // --- Freshness per job type -----------------------------------------------------
  const lastByType = new Map(raw.lastByType.map((j) => [j.jobType, j]));
  const lastOk = new Map(raw.lastSuccessByType.map((j) => [j.jobType, j.finishedAt]));
  const freshness = Object.keys(JOB_TYPE_LABELS).map((jobType) => {
    const last = lastByType.get(jobType);
    const okAt = lastOk.get(jobType) ?? null;
    let tone: Tone = 'muted';
    if (last) {
      if (last.status === 'failed' || isStaleRunning(last, now)) tone = 'bad';
      else if (last.status === 'partial_failed') tone = 'warn';
      else if (last.status === 'running') tone = 'info';
      else if (okAt && now.getTime() - okAt.getTime() > FRESH_DAYS[jobType] * DAY_MS) tone = 'warn';
      else tone = 'ok';
    }
    // The catalog changed after the last indexing: new positions have no embeddings yet.
    const productsOk = lastOk.get('product_import');
    if (jobType === 'rag_index' && tone === 'ok' && productsOk && okAt && productsOk > okAt)
      tone = 'warn';
    return {
      jobType,
      label: JOB_TYPE_LABELS[jobType],
      lastRunAt: iso(last?.startedAt),
      lastStatus: last ? (isStaleRunning(last, now) ? 'stale' : last.status) : null,
      lastSuccessAt: iso(okAt),
      tone,
    };
  });

  // --- Chart: runs per day over the last two weeks --------------------------------
  const chart = Array.from({ length: CHART_DAYS }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (CHART_DAYS - 1 - i));
    return {
      day: localDayKey(d),
      label: String(d.getDate()),
      success: 0,
      partial: 0,
      failed: 0,
      running: 0,
    };
  });
  const byDay = new Map(chart.map((c) => [c.day, c]));
  for (const run of raw.recentRuns) {
    const bucket = byDay.get(localDayKey(run.startedAt));
    if (!bucket) continue;
    if (run.status === 'success') bucket.success++;
    else if (run.status === 'partial_failed') bucket.partial++;
    else if (run.status === 'failed') bucket.failed++;
    else bucket.running++;
  }

  // --- History ------------------------------------------------------------------------
  const history = raw.jobs.map((j) => ({
    id: j.id,
    jobType: j.jobType,
    label: jobLabel(j.jobType),
    city: nameOf(j.br),
    target: j.target ?? '—',
    status: j.status,
    stale: isStaleRunning(j, now),
    startedAt: j.startedAt.toISOString(),
    durationMs: j.finishedAt ? j.finishedAt.getTime() - j.startedAt.getTime() : null,
    summary: summarizeStats(j.stats),
    error: j.error,
  }));

  // --- Headline: the one thing about the data worth knowing ------------------------
  const missingRag = posTotal - indexed;
  const citiesMissingRag = cities.filter((c) => c.ragPct !== null && c.ragPct < 100).length;
  const activeWithoutSite = cities.filter(
    (c) => c.isActive && c.positions > 0 && c.sitePages === 0,
  ).length;
  let headline = 'Данные загружены, проблем не найдено';
  if (posTotal === 0) {
    headline = 'Каталог ещё не загружен: запустите импорт городов и товаров';
  } else if (missingRag > 0) {
    headline = `${num(missingRag)} ${plural(missingRag, ['позиция', 'позиции', 'позиций'])} в ${num(citiesMissingRag)} ${plural(citiesMissingRag, ['городе', 'городах', 'городах'])} без эмбеддингов`;
  } else if (activeWithoutSite > 0) {
    headline = `${num(activeWithoutSite)} ${plural(activeWithoutSite, ['город', 'города', 'городов'])} без базы знаний сайта`;
  } else if (alerts.length > 0) {
    headline = 'Данные загружены, но последнее обновление прошло с ошибкой';
  }

  const jobTypes = [
    ...Object.entries(JOB_TYPE_LABELS),
    ...[...new Set(raw.jobs.map((j) => j.jobType))]
      .filter((t) => !(t in JOB_TYPE_LABELS))
      .map((t) => [t, t] as [string, string]),
  ].map(([value, label]) => ({ value, label }));

  return {
    generatedAt: now.toISOString(),
    filters,
    headline,
    alerts,
    kpis,
    cities,
    freshness,
    chart,
    history,
    historyTotal: raw.jobsTotal,
    cityOptions: raw.cities
      .map((c) => ({ br: c.br, name: c.name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    jobTypes,
  };
}
