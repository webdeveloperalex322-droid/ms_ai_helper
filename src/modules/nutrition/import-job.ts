import type { JobOutcome } from '../catalog-import/job-tracking';
import type { NutritionImportReport } from './services/nutrition-import.service';

/** Maps a `nutrition:import` report to the import_jobs row it leaves behind. */
export function nutritionImportJobOutcome(
  report: NutritionImportReport,
  extra: Record<string, unknown> = {},
): JobOutcome {
  return {
    status: 'success',
    stats: {
      ...extra,
      // The admin dashboard shows "imported" and "total" on every run.
      imported: report.action === 'inserted' ? report.items : 0,
      total: report.items,
      skipped: report.action === 'skipped' ? report.items : 0,
      documentId: report.documentId,
      matched: report.match.exact + report.match.fuzzy + report.match.alias,
      unmatched: report.match.unmatched,
      durationMs: report.durationMs,
    },
  };
}
