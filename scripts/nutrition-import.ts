/**
 * Nutrition import: loads a snapshot of `pnpm nutrition:extract` as the
 * network's active nutrition document and prints how the catalogue matches it.
 *
 * Usage:
 *   pnpm nutrition:import data/nutrition/2024-01-17.json --br <city br> --dry-run
 *   pnpm nutrition:import data/nutrition/2024-01-17.json
 *   pnpm nutrition:import data/nutrition/2024-01-17.json --force
 *
 * No pdfjs needed: runs wherever the database is reachable. Spec 024.
 * Standalone script (no Nest DI), wired by hand like scripts/site-import.ts.
 */
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import { existsSync } from 'fs';
import { readFile } from 'fs/promises';
import { resolve } from 'path';
import * as schema from '../src/database/schema';
import {
  DEFAULT_ALIASES_PATH,
  EXIT_ERROR,
  EXIT_OK,
  formatImportHelp,
  parseImportArgs,
} from '../src/modules/nutrition/cli-options';
import { NutritionSnapshotError, readNutritionSnapshot } from '../src/modules/nutrition/snapshot';
import {
  NutritionImportService,
  type NutritionImportReport,
} from '../src/modules/nutrition/services/nutrition-import.service';
import { nutritionImportJobOutcome } from '../src/modules/nutrition/import-job';
import { ImportJobService } from '../src/modules/catalog-import/services/import-job.service';
import {
  runTrackedJob,
  JOB_TYPE_NUTRITION_IMPORT,
} from '../src/modules/catalog-import/job-tracking';

const envFile = process.env.NODE_ENV === 'test' ? '.env.test' : '.env';
dotenv.config({ path: resolve(process.cwd(), envFile) });

async function readAliases(path: string | null): Promise<Record<string, string | null>> {
  const file = resolve(process.cwd(), path ?? DEFAULT_ALIASES_PATH);
  if (!path && !existsSync(file)) return {};
  const parsed = JSON.parse(await readFile(file, 'utf-8')) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(
      `${file}: aliases must be an object { "<catalogue name>": "<document name>" | null }`,
    );
  }
  for (const [k, v] of Object.entries(parsed)) {
    if (v !== null && typeof v !== 'string')
      throw new Error(`${file}: value of "${k}" must be a string or null`);
  }
  return parsed as Record<string, string | null>;
}

function printReport(r: NutritionImportReport): void {
  const m = r.match;
  console.log(`catalog match (${m.cityName ?? 'вся сеть'}, ${m.products} products):`);
  console.log(
    `  exact ${m.exact}   fuzzy ${m.fuzzy}   alias ${m.alias}   variants(size) ${m.variants}   unmatched ${m.unmatched}`,
  );
  for (const p of m.fuzzyPairs) {
    console.log(`  fuzzy     «${p.product}» → «${p.item}» (${p.score.toFixed(2)})`);
  }
  if (m.unmatchedNames.length)
    console.log(`  unmatched ${m.unmatchedNames.map((n) => `«${n}»`).join(', ')}`);
  console.log('');
  if (r.action === 'dry-run') console.log(`dry run: ${r.items} items, nothing written`);
  else if (r.action === 'skipped')
    console.log(`skipped: the active document ${r.documentId} has the same file and aliases`);
  else {
    console.log(
      `document: inserted ${r.items} items as ${r.documentId}` +
        (r.replacedDocumentId
          ? `, old document ${r.replacedDocumentId} (${r.replacedItems} items) removed`
          : ''),
    );
  }
  console.log(`duration: ${(r.durationMs / 1000).toFixed(1)}s`);
}

async function main(): Promise<number> {
  const parsed = parseImportArgs(process.argv.slice(2));
  if (parsed.kind === 'help') {
    console.log(formatImportHelp());
    return EXIT_OK;
  }
  if (parsed.kind === 'error') {
    console.error(`Error: ${parsed.message}\n`);
    console.error(formatImportHelp());
    return EXIT_ERROR;
  }
  const opts = parsed.options;

  let snapshot;
  try {
    snapshot = await readNutritionSnapshot(resolve(process.cwd(), opts.snapshotPath));
  } catch (err) {
    if (err instanceof NutritionSnapshotError) {
      console.error(`Invalid snapshot: ${err.message}`);
      return EXIT_ERROR;
    }
    throw err;
  }

  const rn = opts.rn ?? process.env.DEFAULT_RN;
  if (!rn) {
    console.error('No --rn given and DEFAULT_RN is not set');
    return EXIT_ERROR;
  }
  const aliases = await readAliases(opts.aliasesPath);

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('DATABASE_URL is not set');
    return EXIT_ERROR;
  }
  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool, { schema });
  const importer = new NutritionImportService(db);

  console.log('Nutrition import');
  console.log(
    `  snapshot: ${opts.snapshotPath}  (${snapshot.items.length} items, ${snapshot.document_date})`,
  );
  console.log(`  rn:       ${rn}   aliases: ${Object.keys(aliases).length}`);
  console.log(`  mode:     ${opts.dryRun ? 'dry-run' : opts.force ? 'force' : 'replace'}`);
  console.log('');

  try {
    const run = () =>
      importer.importSnapshot(snapshot, {
        rn,
        aliases,
        br: opts.br,
        dryRun: opts.dryRun,
        force: opts.force,
      });
    // A dry run writes nothing, so it leaves no trace in the update history either.
    const report = opts.dryRun
      ? await run()
      : await runTrackedJob(
          new ImportJobService(db),
          { jobType: JOB_TYPE_NUTRITION_IMPORT, rn, br: opts.br },
          run,
          (r) =>
            nutritionImportJobOutcome(r, {
              source: 'cli',
              snapshot: opts.snapshotPath,
              parsed: snapshot,
              documentDate: snapshot.document_date,
            }),
        );
    printReport(report);
    return EXIT_OK;
  } finally {
    await pool.end();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error('Import failed:', err instanceof Error ? (err.stack ?? err.message) : err);
    process.exit(EXIT_ERROR);
  });
