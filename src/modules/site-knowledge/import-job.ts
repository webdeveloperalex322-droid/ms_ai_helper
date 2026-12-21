import type { JobOutcome } from '../catalog-import/job-tracking';
import type { ImportReport } from './services/site-page-import.service';

/** Maps a `site:import` report to the import_jobs row it leaves behind. */
export function siteImportJobOutcome(
  report: ImportReport,
  extra: Record<string, unknown> = {},
): JobOutcome {
  const failedPages = report.pages
    .filter((p) => p.action === 'failed')
    .map((p) => ({ url: p.url, error: p.error }));
  const stats = {
    ...extra,
    pages: report.pages.length,
    inserted: report.inserted,
    updated: report.updated,
    skipped: report.skipped,
    failed: report.failed,
    ignored: report.ignored,
    chunksIndexed: report.chunksIndexed,
    chunksFailed: report.chunksFailed,
    durationMs: report.durationMs,
    ...(failedPages.length ? { failedPages } : {}),
  };

  if (report.failed > 0 || report.chunksFailed > 0) {
    return {
      status: 'partial_failed',
      stats,
      error: `Сбой страниц: ${report.failed}, чанков: ${report.chunksFailed}`,
    };
  }
  return { status: 'success', stats };
}
