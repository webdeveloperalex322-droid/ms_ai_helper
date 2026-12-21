import type { JobOutcome } from '../catalog-import/job-tracking';
import type { NutritionSnapshot } from './snapshot';
import type { NutritionImportReport } from './services/nutrition-import.service';

/** Lists in import_jobs.stats are cut: the admin page shows them, the table must stay small. */
export const STATS_LIST_LIMIT = 300;

export interface NutritionJobExtra {
  /** Who started the run: the admin page or a CLI script. */
  source?: 'admin' | 'cli';
  fileName?: string;
  snapshot?: string;
  documentDate?: string;
  /** Parse issues of the snapshot, shown on the admin page (spec 025). */
  parsed?: Pick<NutritionSnapshot, 'skipped' | 'suspicious'>;
}

const cut = <T>(list: T[]) => list.slice(0, STATS_LIST_LIMIT);

/** Maps a nutrition import report to the import_jobs row it leaves behind. */
export function nutritionImportJobOutcome(
  report: NutritionImportReport,
  extra: NutritionJobExtra = {},
): JobOutcome {
  const { parsed, ...rest } = extra;
  const m = report.match;
  return {
    status: 'success',
    stats: {
      ...rest,
      // The admin dashboard shows "imported" and "total" on every run.
      imported: report.action === 'inserted' ? report.items : 0,
      total: report.items,
      skipped: parsed ? parsed.skipped.length : report.action === 'skipped' ? report.items : 0,
      suspicious: parsed ? parsed.suspicious.length : undefined,
      documentId: report.documentId,
      matched: m.exact + m.fuzzy + m.alias,
      unmatched: m.unmatched,
      products: m.products,
      exact: m.exact,
      fuzzy: m.fuzzy,
      alias: m.alias,
      variants: m.variants,
      durationMs: report.durationMs,
      skippedRows: parsed ? cut(parsed.skipped) : undefined,
      suspiciousRows: parsed ? cut(parsed.suspicious) : undefined,
      fuzzyPairs: cut(m.fuzzyPairs),
      unmatchedNames: cut(m.unmatchedNames),
    },
  };
}
