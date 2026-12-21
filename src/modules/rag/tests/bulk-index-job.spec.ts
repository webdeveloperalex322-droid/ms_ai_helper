import { describe, it, expect } from 'vitest';
import { ragIndexJobOutcome } from '../bulk-index-job';
import type { BulkIndexReport } from '../services/bulk-indexer.service';

const base: BulkIndexReport = {
  total: 10,
  processed: 8,
  skipped: 2,
  failed: 0,
  durationMs: 1500,
  failures: [],
  dryRun: false,
  aborted: false,
};

describe('ragIndexJobOutcome', () => {
  it('is success when nothing failed', () => {
    const out = ragIndexJobOutcome(base, { provider: 'mock' });
    expect(out.status).toBe('success');
    expect(out.stats).toMatchObject({ provider: 'mock', total: 10, processed: 8, skipped: 2 });
  });

  it('is partial_failed when rows failed, keeping at most 20 failures', () => {
    const failures = Array.from({ length: 30 }, (_, i) => ({
      productId: `p${i}`,
      br: 'b',
      target: 'WEB',
      reason: 'x',
    }));
    const out = ragIndexJobOutcome({ ...base, failed: 30, failures });
    expect(out.status).toBe('partial_failed');
    expect(out.error).toContain('30');
    expect((out.stats.failures as unknown[]).length).toBe(20);
  });

  it('is partial_failed when interrupted', () => {
    const out = ragIndexJobOutcome({ ...base, aborted: true });
    expect(out.status).toBe('partial_failed');
    expect(out.error).toContain('SIGINT');
  });

  it('is failed when no catalog rows matched', () => {
    const out = ragIndexJobOutcome({ ...base, total: 0, processed: 0, skipped: 0 });
    expect(out.status).toBe('failed');
  });
});
