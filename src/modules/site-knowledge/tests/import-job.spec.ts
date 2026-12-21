import { describe, it, expect } from 'vitest';
import { siteImportJobOutcome } from '../import-job';
import type { ImportReport } from '../services/site-page-import.service';

const base: ImportReport = {
  pages: [
    { url: 'https://x.ru/delivery', action: 'inserted', chunks: 3 },
    { url: 'https://x.ru/bonus', action: 'skipped', chunks: 2 },
  ],
  inserted: 1,
  updated: 0,
  skipped: 1,
  failed: 0,
  ignored: 0,
  chunksIndexed: 3,
  chunksFailed: 0,
  durationMs: 900,
  dryRun: false,
};

describe('siteImportJobOutcome', () => {
  it('is success when no page or chunk failed', () => {
    const out = siteImportJobOutcome(base, { snapshot: 'tyumen.json' });
    expect(out.status).toBe('success');
    expect(out.stats).toMatchObject({
      snapshot: 'tyumen.json',
      pages: 2,
      inserted: 1,
      chunksIndexed: 3,
    });
    expect(out.stats).not.toHaveProperty('failedPages');
  });

  it('is partial_failed and lists failed pages', () => {
    const out = siteImportJobOutcome({
      ...base,
      pages: [
        ...base.pages,
        { url: 'https://x.ru/promo', action: 'failed', chunks: 0, error: 'embed' },
      ],
      failed: 1,
    });
    expect(out.status).toBe('partial_failed');
    expect(out.stats.failedPages).toEqual([{ url: 'https://x.ru/promo', error: 'embed' }]);
  });

  it('is partial_failed when only chunks failed', () => {
    const out = siteImportJobOutcome({ ...base, chunksFailed: 2 });
    expect(out.status).toBe('partial_failed');
    expect(out.error).toContain('2');
  });
});
