import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq } from 'drizzle-orm';
import { DATABASE_TOKEN, type DrizzleDB } from '../../../database/database.module';
import { importJobs, nutritionDocuments, nutritionItems } from '../../../database/schema';
import { ImportJobService } from '../../catalog-import/services/import-job.service';
import { JOB_TYPE_NUTRITION_IMPORT, runTrackedJob } from '../../catalog-import/job-tracking';
import { MAX_SKIPPED_SHARE } from '../cli-options';
import { nutritionImportJobOutcome } from '../import-job';
import { buildSnapshotFromPdf, type PdfSnapshotResult } from '../pdf/pdf-snapshot';
import { DEFAULT_NUTRITION_SOURCE_URL } from '../snapshot';
import { NutritionImportService } from './nutrition-import.service';

/** Same as nginx `client_max_body_size` on prod (spec 025, R5). */
export const MAX_PDF_BYTES = 10 * 1024 * 1024;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** A file the admin can fix: wrong type, date, or a table that does not parse. */
export class NutritionPdfImportError extends Error {
  constructor(
    message: string,
    readonly code: 'bad_request' | 'busy' = 'bad_request',
  ) {
    super(message);
    this.name = 'NutritionPdfImportError';
  }
}

export interface NutritionPdfImportInput {
  bytes: Uint8Array;
  fileName: string;
  /** YYYY-MM-DD the figures are valid for. */
  date: string;
  rn: string;
}

export type NutritionPdfImportResult = Record<string, unknown> & { durationMs: number };

export interface ActiveNutritionDocument {
  id: string;
  title: string;
  date: string;
  items: number;
  incomplete: number;
  importedAt: string | null;
  fileHash: string;
  sourceUrl: string;
  aliases: Record<string, string | null>;
}

export interface NutritionImportStatus {
  current: Omit<ActiveNutritionDocument, 'aliases' | 'sourceUrl'> | null;
  lastJob: {
    status: string;
    startedAt: string | null;
    finishedAt: string | null;
    error: string | null;
    stats: Record<string, unknown> | null;
  } | null;
  running: boolean;
  maxBytes: number;
}

/** Checks done before parsing; throws a message the admin can act on. */
export function validatePdfInput(input: NutritionPdfImportInput, today = new Date()): void {
  if (!input.bytes.length) throw new NutritionPdfImportError('Файл пустой');
  if (input.bytes.length > MAX_PDF_BYTES) {
    throw new NutritionPdfImportError(
      `Файл больше ${MAX_PDF_BYTES / 1024 / 1024} МБ: ${(input.bytes.length / 1024 / 1024).toFixed(1)} МБ`,
    );
  }
  const head = Buffer.from(input.bytes.subarray(0, 5)).toString('latin1');
  if (head !== '%PDF-') throw new NutritionPdfImportError('Файл не похож на PDF');

  if (!ISO_DATE_RE.test(input.date) || Number.isNaN(Date.parse(input.date))) {
    throw new NutritionPdfImportError('Укажите дату документа');
  }
  const todayIso = today.toISOString().slice(0, 10);
  if (input.date > todayIso) {
    throw new NutritionPdfImportError('Дата документа не может быть позже сегодняшней');
  }
}

/** Checks done after parsing: nothing found, or too much lost to be trusted. */
export function validateParsed(parsed: PdfSnapshotResult): void {
  const { items, skipped } = parsed.snapshot;
  if (items.length === 0) {
    throw new NutritionPdfImportError(
      'В файле не найдена таблица калорийности (заголовок «Наименование | Белки | Жиры | Углеводы …»)',
    );
  }
  const total = items.length + skipped.length;
  if (skipped.length / total > MAX_SKIPPED_SHARE) {
    const examples = skipped
      .slice(0, 3)
      .map((s) => `стр. ${s.page}: «${s.raw}»`)
      .join('; ');
    throw new NutritionPdfImportError(
      `Не разобрано ${skipped.length} строк из ${total} (больше ${MAX_SKIPPED_SHARE * 100} %). ` +
        `Похоже, вёрстка таблицы изменилась. Примеры: ${examples}`,
    );
  }
}

/**
 * Admin upload of the network's nutrition PDF (spec 025): parses it the way
 * `pnpm nutrition:extract` does and replaces the active reference — always,
 * even with the same file — keeping the hand-made aliases. A file that fails
 * the checks changes nothing; every run, refused or not, is in import_jobs.
 */
@Injectable()
export class NutritionPdfImportService {
  private running = false;
  protected importer: Pick<NutritionImportService, 'importSnapshot'>;
  protected jobs: Pick<
    ImportJobService,
    'create' | 'markSuccess' | 'markFailed' | 'markPartialFailed'
  >;

  constructor(@Inject(DATABASE_TOKEN) private readonly db: DrizzleDB) {
    this.importer = new NutritionImportService(db);
    this.jobs = new ImportJobService(db);
  }

  get isRunning(): boolean {
    return this.running;
  }

  async importPdf(input: NutritionPdfImportInput): Promise<NutritionPdfImportResult> {
    if (this.running) {
      throw new NutritionPdfImportError('Импорт уже идёт, дождитесь окончания', 'busy');
    }
    this.running = true;
    const started = Date.now();
    try {
      const extra = (parsed: PdfSnapshotResult) => ({
        source: 'admin' as const,
        fileName: input.fileName,
        documentDate: input.date,
        parsed: parsed.snapshot,
      });
      const { report, parsed } = await runTrackedJob(
        this.jobWriter(),
        { jobType: JOB_TYPE_NUTRITION_IMPORT, rn: input.rn },
        async () => {
          validatePdfInput(input);
          const active = await this.activeDocument(input.rn);
          const parsed = await this.parse(input.bytes, {
            title: input.fileName,
            date: input.date,
            sourceUrl: active?.sourceUrl ?? DEFAULT_NUTRITION_SOURCE_URL,
          });
          validateParsed(parsed);
          const report = await this.importer.importSnapshot(parsed.snapshot, {
            rn: input.rn,
            aliases: active?.aliases ?? {},
            br: null,
            dryRun: false,
            force: true,
          });
          return { report, parsed };
        },
        (r) => nutritionImportJobOutcome(r.report, extra(r.parsed)),
      );
      return {
        ...nutritionImportJobOutcome(report, extra(parsed)).stats,
        pages: parsed.pages,
        durationMs: Date.now() - started,
      };
    } finally {
      this.running = false;
    }
  }

  async status(rn: string): Promise<NutritionImportStatus> {
    const [active, lastJob] = await Promise.all([this.activeDocument(rn), this.lastJob(rn)]);
    return {
      current: active
        ? {
            id: active.id,
            title: active.title,
            date: active.date,
            items: active.items,
            incomplete: active.incomplete,
            importedAt: active.importedAt,
            fileHash: active.fileHash,
          }
        : null,
      lastJob,
      running: this.running,
      maxBytes: MAX_PDF_BYTES,
    };
  }

  protected jobWriter(): Pick<
    ImportJobService,
    'create' | 'markSuccess' | 'markFailed' | 'markPartialFailed'
  > {
    return this.jobs;
  }

  protected parse(
    bytes: Uint8Array,
    meta: { title: string; date: string; sourceUrl: string },
  ): Promise<PdfSnapshotResult> {
    return buildSnapshotFromPdf(bytes, meta);
  }

  protected async activeDocument(rn: string): Promise<ActiveNutritionDocument | null> {
    const [doc] = await this.db
      .select()
      .from(nutritionDocuments)
      .where(and(eq(nutritionDocuments.rn, rn), eq(nutritionDocuments.isActive, true)))
      .limit(1);
    if (!doc) return null;
    const [row] = await this.db
      .select({ n: count() })
      .from(nutritionItems)
      .where(
        and(eq(nutritionItems.documentId, doc.id), eq(nutritionItems.compositionComplete, false)),
      );
    return {
      id: doc.id,
      title: doc.title,
      date: doc.documentDate,
      items: doc.itemsCount,
      incomplete: Number(row?.n ?? 0),
      importedAt: doc.importedAt ? new Date(doc.importedAt).toISOString() : null,
      fileHash: doc.fileHash,
      sourceUrl: doc.sourceUrl,
      aliases: (doc.aliases as Record<string, string | null>) ?? {},
    };
  }

  protected async lastJob(rn: string): Promise<NutritionImportStatus['lastJob']> {
    const [job] = await this.db
      .select()
      .from(importJobs)
      .where(and(eq(importJobs.jobType, JOB_TYPE_NUTRITION_IMPORT), eq(importJobs.rn, rn)))
      .orderBy(desc(importJobs.startedAt))
      .limit(1);
    if (!job) return null;
    return {
      status: job.status,
      startedAt: job.startedAt ? new Date(job.startedAt).toISOString() : null,
      finishedAt: job.finishedAt ? new Date(job.finishedAt).toISOString() : null,
      error: job.error ?? null,
      stats: (job.stats as Record<string, unknown>) ?? null,
    };
  }
}
