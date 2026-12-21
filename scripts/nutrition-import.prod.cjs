/**
 * Prod runner for `pnpm nutrition:import` (spec 024). The app image has no
 * dist/scripts and no tsx, so this file wires the compiled dist/src services
 * exactly like scripts/nutrition-import.ts, minus dotenv: the app container
 * already has .env.prod in its environment.
 *
 *   docker cp scripts/nutrition-import.prod.cjs ai_assistant_app:/app/nutrition-import.cjs
 *   docker cp data/nutrition/2024-01-17.json ai_assistant_app:/app/nutrition-2024-01-17.json
 *   docker cp data/nutrition/aliases.json ai_assistant_app:/app/nutrition-aliases.json
 *   docker exec -w /app ai_assistant_app node nutrition-import.cjs nutrition-2024-01-17.json \
 *     --aliases nutrition-aliases.json [--br <city br>] [--dry-run] [--force]
 */
const { readFileSync } = require('fs');
const { resolve } = require('path');
const { drizzle } = require('drizzle-orm/node-postgres');
const { Pool } = require('pg');

const dist = (p) => require(resolve(process.cwd(), 'dist/src', p));
const schema = dist('database/schema');
const { parseImportArgs, formatImportHelp, EXIT_OK, EXIT_ERROR } = dist(
  'modules/nutrition/cli-options',
);
const { readNutritionSnapshot } = dist('modules/nutrition/snapshot');
const { NutritionImportService } = dist('modules/nutrition/services/nutrition-import.service');
const { nutritionImportJobOutcome } = dist('modules/nutrition/import-job');
const { ImportJobService } = dist('modules/catalog-import/services/import-job.service');
const { runTrackedJob, JOB_TYPE_NUTRITION_IMPORT } = dist('modules/catalog-import/job-tracking');

async function main() {
  const parsed = parseImportArgs(process.argv.slice(2));
  if (parsed.kind === 'help') return (console.log(formatImportHelp()), EXIT_OK);
  if (parsed.kind === 'error') return (console.error(parsed.message), EXIT_ERROR);
  const opts = parsed.options;

  const snapshot = await readNutritionSnapshot(resolve(process.cwd(), opts.snapshotPath));
  const aliases = opts.aliasesPath
    ? JSON.parse(readFileSync(resolve(process.cwd(), opts.aliasesPath), 'utf-8'))
    : {};
  const rn = opts.rn || process.env.DEFAULT_RN;
  if (!rn) return (console.error('No --rn given and DEFAULT_RN is not set'), EXIT_ERROR);

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema });
  const importer = new NutritionImportService(db);
  try {
    const run = () =>
      importer.importSnapshot(snapshot, {
        rn,
        aliases,
        br: opts.br,
        dryRun: opts.dryRun,
        force: opts.force,
      });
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
    const m = report.match;
    console.log(
      `${report.action}: ${report.items} items, document ${report.documentId ?? '-'}; ` +
        `match exact ${m.exact} fuzzy ${m.fuzzy} alias ${m.alias} unmatched ${m.unmatched} of ${m.products}`,
    );
    return EXIT_OK;
  } finally {
    await pool.end();
  }
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error('Import failed:', err && err.stack ? err.stack : err);
    process.exit(EXIT_ERROR);
  });
