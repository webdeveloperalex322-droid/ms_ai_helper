/**
 * Argument parsing for `pnpm nutrition:extract` and `pnpm nutrition:import`
 * (spec 024, contracts/cli-nutrition.md). Side-effect free; scripts/ wires it
 * to the real world (ADR-009).
 */
import { DEFAULT_NUTRITION_SOURCE_URL } from './snapshot';

export const EXIT_OK = 0;
export const EXIT_ERROR = 1;
export const EXIT_PARTIAL = 3;

/** More skipped rows than this share means the layout changed: exit 3. */
export const MAX_SKIPPED_SHARE = 0.05;

export const DEFAULT_ALIASES_PATH = 'data/nutrition/aliases.json';

export type CliParseResult<T> =
  | { kind: 'options'; options: T }
  | { kind: 'help' }
  | { kind: 'error'; message: string };

export interface ExtractCliOptions {
  pdfPath: string | null;
  fromUrl: string | null;
  out: string;
  sourceUrl: string;
  /** YYYY-MM-DD, or null to read it from the file name. */
  date: string | null;
}

export interface ImportCliOptions {
  snapshotPath: string;
  rn: string | null;
  br: string | null;
  aliasesPath: string | null;
  dryRun: boolean;
  force: boolean;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** "… СМ РФ 17.01.2024.pdf" → "2024-01-17". */
export function dateFromFileName(name: string): string | null {
  const m = name.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const iso = name.match(/(\d{4})-(\d{2})-(\d{2})/);
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : null;
}

interface Collected {
  positional: string[];
  values: Record<string, string>;
  flags: Set<string>;
}

function collect(
  argv: string[],
  valueFlags: string[],
  boolFlags: string[],
): Collected | { error: string } {
  const out: Collected = { positional: [], values: {}, flags: new Set() };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) {
      out.positional.push(token);
      continue;
    }
    const eq = token.indexOf('=');
    const flag = eq === -1 ? token : token.slice(0, eq);
    if (boolFlags.includes(flag)) {
      if (eq !== -1) return { error: `${flag} does not take a value` };
      out.flags.add(flag);
      continue;
    }
    if (!valueFlags.includes(flag)) return { error: `Unknown option: ${flag}` };
    const value = eq === -1 ? argv[++i] : token.slice(eq + 1);
    if (value === undefined || value.startsWith('--')) return { error: `${flag} needs a value` };
    out.values[flag] = value;
  }
  return out;
}

export function parseExtractArgs(argv: string[]): CliParseResult<ExtractCliOptions> {
  if (argv.some((a) => a === '--help' || a === '-h')) return { kind: 'help' };
  const c = collect(argv, ['--out', '--source-url', '--date', '--from-url'], []);
  if ('error' in c) return { kind: 'error', message: c.error };
  if (c.positional.length > 1) return { kind: 'error', message: 'Only one PDF file can be given' };

  const pdfPath = c.positional[0] ?? null;
  const fromUrl = c.values['--from-url'] ?? null;
  if (!pdfPath && !fromUrl) return { kind: 'error', message: 'Give a PDF file or --from-url' };
  if (pdfPath && fromUrl) return { kind: 'error', message: 'Give either a PDF file or --from-url' };
  const out = c.values['--out'];
  if (!out) return { kind: 'error', message: '--out is required' };

  const date = c.values['--date'] ?? (pdfPath ? dateFromFileName(pdfPath) : null);
  if (date && !ISO_DATE_RE.test(date)) {
    return { kind: 'error', message: '--date must be YYYY-MM-DD' };
  }
  if (!date && pdfPath) {
    return { kind: 'error', message: 'No date in the file name: give --date YYYY-MM-DD' };
  }

  return {
    kind: 'options',
    options: {
      pdfPath,
      fromUrl,
      out,
      sourceUrl: c.values['--source-url'] ?? fromUrl ?? DEFAULT_NUTRITION_SOURCE_URL,
      date,
    },
  };
}

export function parseImportArgs(argv: string[]): CliParseResult<ImportCliOptions> {
  if (argv.some((a) => a === '--help' || a === '-h')) return { kind: 'help' };
  const c = collect(argv, ['--rn', '--br', '--aliases'], ['--dry-run', '--force']);
  if ('error' in c) return { kind: 'error', message: c.error };
  if (c.positional.length !== 1)
    return { kind: 'error', message: 'Give exactly one snapshot file' };

  for (const flag of ['--rn', '--br']) {
    const v = c.values[flag];
    if (v && !UUID_RE.test(v)) return { kind: 'error', message: `${flag} must be a UUID` };
  }

  return {
    kind: 'options',
    options: {
      snapshotPath: c.positional[0],
      rn: c.values['--rn'] ?? null,
      br: c.values['--br'] ?? null,
      aliasesPath: c.values['--aliases'] ?? null,
      dryRun: c.flags.has('--dry-run'),
      force: c.flags.has('--force'),
    },
  };
}

export function formatExtractHelp(): string {
  return [
    'Usage: pnpm nutrition:extract <file.pdf> --out data/nutrition/<date>.json',
    '         [--source-url <url>] [--date YYYY-MM-DD] [--from-url <yandex-disk-public-link>]',
    '',
    'Parses the "Информация для потребителя" PDF into a snapshot. Needs pdfjs-dist (dev dependency).',
    '  --out          snapshot path (required)',
    `  --source-url   link shown to guests (default ${DEFAULT_NUTRITION_SOURCE_URL})`,
    '  --date         date the figures are valid for (default: DD.MM.YYYY from the file name)',
    '  --from-url     download the file from a public Yandex Disk link instead of reading <file.pdf>',
  ].join('\n');
}

export function formatImportHelp(): string {
  return [
    'Usage: pnpm nutrition:import <snapshot.json> [--rn <uuid>] [--br <uuid>]',
    `         [--aliases ${DEFAULT_ALIASES_PATH}] [--dry-run] [--force]`,
    '',
    "Loads the snapshot as the network's active nutrition document and prints the catalogue match.",
    '  --rn        retail network (default DEFAULT_RN)',
    '  --br        city for the match report (default: every product of the network)',
    `  --aliases   manual name pairs (default ${DEFAULT_ALIASES_PATH} when present)`,
    '  --dry-run   parse, match and report without writing',
    '  --force     import even when the file and aliases did not change',
  ].join('\n');
}
