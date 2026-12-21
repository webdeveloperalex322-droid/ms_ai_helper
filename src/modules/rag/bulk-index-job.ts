import type { JobOutcome } from '../catalog-import/job-tracking';
import type { BulkIndexReport } from './services/bulk-indexer.service';

const MAX_STORED_FAILURES = 20;

/** Maps a `rag:index-all` report to the import_jobs row it leaves behind. */
export function ragIndexJobOutcome(
  report: BulkIndexReport,
  extra: Record<string, unknown> = {},
): JobOutcome {
  const stats = {
    ...extra,
    total: report.total,
    processed: report.processed,
    skipped: report.skipped,
    failed: report.failed,
    durationMs: report.durationMs,
    aborted: report.aborted,
    failures: report.failures.slice(0, MAX_STORED_FAILURES),
  };

  if (report.total === 0) {
    return { status: 'failed', stats, error: 'Нет строк каталога по фильтрам' };
  }
  if (report.aborted) {
    return { status: 'partial_failed', stats, error: 'Прервано оператором (SIGINT)' };
  }
  if (report.failed > 0) {
    return {
      status: 'partial_failed',
      stats,
      error: `Не проиндексировано позиций: ${report.failed}`,
    };
  }
  return { status: 'success', stats };
}
