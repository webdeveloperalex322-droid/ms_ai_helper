/**
 * Nutrition extract: parses the network's "Информация для потребителя" PDF
 * (footer link "Калорийность и состав") into a snapshot for `pnpm nutrition:import`.
 *
 * Usage:
 *   pnpm nutrition:extract data/nutrition/consumer-info-2024-01-17.pdf --out data/nutrition/2024-01-17.json
 *   pnpm nutrition:extract --from-url https://disk.yandex.ru/i/WFSfmU64C_wv7g --out data/nutrition/new.json
 *
 * Needs pdfjs-dist (dev dependency); touches no database. Spec 024.
 */
import { createHash } from 'crypto';
import { readFile } from 'fs/promises';
import { basename, resolve } from 'path';
import {
  EXIT_ERROR,
  EXIT_OK,
  EXIT_PARTIAL,
  MAX_SKIPPED_SHARE,
  dateFromFileName,
  formatExtractHelp,
  parseExtractArgs,
} from '../src/modules/nutrition/cli-options';
import { loadPdfTextItems } from '../src/modules/nutrition/pdf/pdf-text-source';
import { parseNutritionTable } from '../src/modules/nutrition/pdf/nutrition-table-parser';
import {
  NUTRITION_SNAPSHOT_VERSION,
  writeNutritionSnapshot,
} from '../src/modules/nutrition/snapshot';

const YANDEX_PUBLIC_API = 'https://cloud-api.yandex.net/v1/disk/public/resources';

/** Public Yandex Disk link → file name and bytes, through the documented public API. */
async function download(publicUrl: string): Promise<{ name: string; bytes: Uint8Array }> {
  const key = encodeURIComponent(publicUrl);
  const meta = await fetch(`${YANDEX_PUBLIC_API}?public_key=${key}`);
  if (!meta.ok) throw new Error(`Yandex Disk metadata: HTTP ${meta.status}`);
  const { name } = (await meta.json()) as { name?: string };
  const link = await fetch(`${YANDEX_PUBLIC_API}/download?public_key=${key}`);
  if (!link.ok) throw new Error(`Yandex Disk download link: HTTP ${link.status}`);
  const { href } = (await link.json()) as { href?: string };
  if (!href) throw new Error('Yandex Disk returned no download link');
  const file = await fetch(href);
  if (!file.ok) throw new Error(`Yandex Disk file: HTTP ${file.status}`);
  return { name: name ?? 'document.pdf', bytes: new Uint8Array(await file.arrayBuffer()) };
}

async function main(): Promise<number> {
  const parsed = parseExtractArgs(process.argv.slice(2));
  if (parsed.kind === 'help') {
    console.log(formatExtractHelp());
    return EXIT_OK;
  }
  if (parsed.kind === 'error') {
    console.error(`Error: ${parsed.message}\n`);
    console.error(formatExtractHelp());
    return EXIT_ERROR;
  }
  const opts = parsed.options;

  let title: string;
  let bytes: Uint8Array;
  if (opts.fromUrl) {
    ({ name: title, bytes } = await download(opts.fromUrl));
  } else {
    title = basename(opts.pdfPath!);
    bytes = new Uint8Array(await readFile(resolve(process.cwd(), opts.pdfPath!)));
  }
  const date = opts.date ?? dateFromFileName(title);
  if (!date) {
    console.error(`Error: no date in "${title}": give --date YYYY-MM-DD`);
    return EXIT_ERROR;
  }

  const hash = `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
  const table = parseNutritionTable(await loadPdfTextItems(bytes));
  if (table.items.length === 0) {
    console.error('Error: no table rows found (header "Наименование | Белки | …" not recognised)');
    return EXIT_ERROR;
  }

  const out = resolve(process.cwd(), opts.out);
  await writeNutritionSnapshot(out, {
    version: NUTRITION_SNAPSHOT_VERSION,
    title,
    source_url: opts.sourceUrl,
    document_date: date,
    file_hash: hash,
    extracted_at: new Date().toISOString(),
    items: table.items,
    skipped: table.skipped,
    suspicious: table.suspicious,
  });

  console.log('Nutrition extract');
  console.log(`  file:  ${title}  (${table.pages} pages, ${hash.slice(0, 19)}…)`);
  console.log(`  date:  ${date}`);
  console.log(`  out:   ${opts.out}`);
  console.log(
    `  sections: ${Object.entries(table.sections)
      .map(([s, n]) => `${s} ${n}`)
      .join(', ')}`,
  );
  console.log(
    `items: ${table.items.length}   skipped: ${table.skipped.length}   suspicious: ${table.suspicious.length}`,
  );
  for (const s of table.skipped)
    console.log(`  skipped    p.${s.page}  ${s.reason.padEnd(15)} «${s.raw}»`);
  for (const s of table.suspicious)
    console.log(`  suspicious p.${s.page}  ${s.reason.padEnd(15)} «${s.raw}»`);

  const total = table.items.length + table.skipped.length;
  return table.skipped.length / total > MAX_SKIPPED_SHARE ? EXIT_PARTIAL : EXIT_OK;
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error('Extract failed:', err instanceof Error ? (err.stack ?? err.message) : err);
    process.exit(EXIT_ERROR);
  });
