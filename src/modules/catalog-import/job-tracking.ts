import type { ImportJobService } from './services/import-job.service';

/** Job types written by the CLI scripts (catalog imports write their own types). */
export const JOB_TYPE_RAG_INDEX = 'rag_index';
export const JOB_TYPE_SITE_IMPORT = 'site_import';
export const JOB_TYPE_NUTRITION_IMPORT = 'nutrition_import';

export interface JobOutcome {
  status: 'success' | 'partial_failed' | 'failed';
  stats: Record<string, unknown>;
  error?: string;
}

export interface TrackedJobInfo {
  jobType: string;
  rn: string;
  br?: string | null;
  target?: string | null;
}

type JobWriter = Pick<
  ImportJobService,
  'create' | 'markSuccess' | 'markFailed' | 'markPartialFailed'
>;
type Warn = (message: string) => void;

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Runs `work` and records it as an import_jobs row: `running` at the start,
 * then the status `toOutcome` derives from the result. A thrown error marks the
 * job failed and is rethrown.
 *
 * Bookkeeping is best-effort: if the jobs table cannot be written, the work
 * still runs and only a warning is printed — history must never block an
 * indexing or import run.
 */
export async function runTrackedJob<T>(
  jobs: JobWriter,
  info: TrackedJobInfo,
  work: () => Promise<T>,
  toOutcome: (result: T) => JobOutcome,
  warn: Warn = (m) => console.warn(m),
): Promise<T> {
  let jobId: string | null = null;
  try {
    const job = await jobs.create({
      jobType: info.jobType,
      rn: info.rn,
      br: info.br ?? null,
      target: info.target ?? null,
      status: 'running',
    });
    jobId = job.id;
  } catch (err) {
    warn(`warning: could not record ${info.jobType} in import_jobs: ${errorText(err)}`);
  }

  let result: T;
  try {
    result = await work();
  } catch (err) {
    if (jobId) await safely(() => jobs.markFailed(jobId!, errorText(err)), warn);
    throw err;
  }

  if (jobId) {
    const id = jobId;
    const outcome = toOutcome(result);
    await safely(() => {
      if (outcome.status === 'success') return jobs.markSuccess(id, outcome.stats);
      if (outcome.status === 'partial_failed') {
        return jobs.markPartialFailed(id, outcome.error ?? 'partial failure', outcome.stats);
      }
      return jobs.markFailed(id, outcome.error ?? 'failed', outcome.stats);
    }, warn);
  }
  return result;
}

async function safely(write: () => Promise<void>, warn: Warn): Promise<void> {
  try {
    await write();
  } catch (err) {
    warn(`warning: could not update import_jobs: ${errorText(err)}`);
  }
}
