/**
 * Snapshot of the parsed "Информация для потребителя" PDF (spec 024):
 * written by `pnpm nutrition:extract`, read by `pnpm nutrition:import`.
 * Reviewable in git; lets prod import without the PDF tooling.
 */
import { readFile, writeFile, mkdir } from 'fs/promises';
import { dirname } from 'path';

export const NUTRITION_SNAPSHOT_VERSION = 1;

export const DEFAULT_NUTRITION_SOURCE_URL = 'https://disk.yandex.ru/i/WFSfmU64C_wv7g';

export interface SnapshotItem {
  page: number;
  section: string;
  name: string;
  protein: number;
  fat: number;
  carbs: number;
  kcal: number;
  kj: number | null;
  composition: string;
  net_weight_g: number | null;
  net_weight_raw: string | null;
}

export interface SnapshotIssue {
  page: number;
  reason: string;
  raw: string;
}

export interface NutritionSnapshot {
  version: number;
  title: string;
  source_url: string;
  /** YYYY-MM-DD: the date the figures are valid for. */
  document_date: string;
  file_hash: string;
  extracted_at: string;
  items: SnapshotItem[];
  skipped: SnapshotIssue[];
  suspicious: SnapshotIssue[];
}

/**
 * The PDF cuts the longest compositions at the cell edge, which leaves the
 * brackets unbalanced. Such a text lists only part of the ingredients.
 */
export function isCompositionComplete(text: string): boolean {
  let depth = 0;
  for (const ch of text) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (depth < 0) return false;
  }
  return depth === 0;
}

export class NutritionSnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NutritionSnapshotError';
  }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function str(obj: Record<string, unknown>, field: string, where: string): string {
  const v = obj[field];
  if (typeof v !== 'string' || !v.trim()) {
    throw new NutritionSnapshotError(`${where}: field "${field}" must be a non-empty string`);
  }
  return v;
}

function num(obj: Record<string, unknown>, field: string, where: string): number {
  const v = obj[field];
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw new NutritionSnapshotError(`${where}: field "${field}" must be a number`);
  }
  return v;
}

function numOrNull(obj: Record<string, unknown>, field: string, where: string): number | null {
  return obj[field] == null ? null : num(obj, field, where);
}

function validateItem(input: unknown, index: number): SnapshotItem {
  const where = `items[${index}]`;
  if (!input || typeof input !== 'object')
    throw new NutritionSnapshotError(`${where}: must be an object`);
  const o = input as Record<string, unknown>;
  return {
    page: num(o, 'page', where),
    section: str(o, 'section', where),
    name: str(o, 'name', where),
    protein: num(o, 'protein', where),
    fat: num(o, 'fat', where),
    carbs: num(o, 'carbs', where),
    kcal: num(o, 'kcal', where),
    kj: numOrNull(o, 'kj', where),
    composition: str(o, 'composition', where),
    net_weight_g: numOrNull(o, 'net_weight_g', where),
    net_weight_raw: typeof o.net_weight_raw === 'string' ? o.net_weight_raw : null,
  };
}

function issues(input: unknown): SnapshotIssue[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({
      page: Number(x.page) || 0,
      reason: String(x.reason ?? ''),
      raw: String(x.raw ?? ''),
    }));
}

export function validateNutritionSnapshot(input: unknown): NutritionSnapshot {
  if (!input || typeof input !== 'object') {
    throw new NutritionSnapshotError('snapshot must be a JSON object');
  }
  const o = input as Record<string, unknown>;
  if (o.version !== NUTRITION_SNAPSHOT_VERSION) {
    throw new NutritionSnapshotError(
      `snapshot: unsupported version ${String(o.version)} (expected ${NUTRITION_SNAPSHOT_VERSION})`,
    );
  }
  const date = str(o, 'document_date', 'snapshot');
  if (!DATE_RE.test(date))
    throw new NutritionSnapshotError('snapshot: document_date must be YYYY-MM-DD');
  if (!Array.isArray(o.items))
    throw new NutritionSnapshotError('snapshot: field "items" must be an array');

  return {
    version: NUTRITION_SNAPSHOT_VERSION,
    title: str(o, 'title', 'snapshot'),
    source_url: str(o, 'source_url', 'snapshot'),
    document_date: date,
    file_hash: str(o, 'file_hash', 'snapshot'),
    extracted_at: typeof o.extracted_at === 'string' ? o.extracted_at : '',
    items: o.items.map(validateItem),
    skipped: issues(o.skipped),
    suspicious: issues(o.suspicious),
  };
}

export async function readNutritionSnapshot(filePath: string): Promise<NutritionSnapshot> {
  const raw = await readFile(filePath, 'utf-8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new NutritionSnapshotError(`snapshot is not valid JSON: ${(err as Error).message}`);
  }
  return validateNutritionSnapshot(parsed);
}

export async function writeNutritionSnapshot(
  filePath: string,
  snapshot: NutritionSnapshot,
): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf-8');
}
