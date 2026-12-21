/**
 * Table parser for the "Информация для потребителя" PDF (spec 024, research R2/R3).
 * Input: positioned text items from pdf-text-source; output: one row per dish.
 * Pure function, no I/O.
 *
 * Layout facts the parser relies on (measured on the 2024-01-17 document):
 * - Each table page has a header row: Наименование | Белки | Жиры | Углеводы |
 *   Ккал | кДж | Состав | Масса нетто. Case and wording vary, and continuation
 *   pages have no header: the last header's column positions carry over.
 * - Every page repeats the section title at the top (y ≈ 530), followed by a
 *   storage note that may wrap.
 * - The protein value is the row anchor; numbers and the net weight share its y.
 * - Compositions run as one continuous column with the same line spacing
 *   between dishes as inside a dish, so no gap marks the row boundary. Their
 *   visible block sits about 0, 1 or 2 half-lines below the anchor (the Excel
 *   cells hold blank lines). The column is split by dynamic programming into
 *   contiguous blocks that best fit that offset.
 */
import type { PdfTextItem } from './pdf-text-source';
import { isCompositionComplete, type SnapshotIssue, type SnapshotItem } from '../snapshot';

export interface ParsedTable {
  items: SnapshotItem[];
  skipped: SnapshotIssue[];
  suspicious: SnapshotIssue[];
  /** Section name → number of items, in document order. */
  sections: Record<string, number>;
  pages: number;
}

interface Layout {
  p: number;
  f: number;
  c: number;
  kcal: number;
  kj: number;
  comp: number;
  mass: number;
}

const HEADER: Record<keyof Layout | 'name', RegExp> = {
  name: /^наименование$/i,
  p: /^белки$/i,
  f: /^жиры$/i,
  c: /^углеводы$/i,
  kcal: /^ккал$/i,
  kj: /^кдж$/i,
  comp: /^состав$/i,
  mass: /^масса нетто/i,
};
const HEADER_WORDS =
  /^(наименование|белки|жиры|углеводы|ккал|кдж|состав|масса нетто.*|сроки|годности)$/i;

const NUM_RE = /^\d+(?:[.,]+\d+)?$/;
const MASS_RE = /^\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)*(?:\s*г)?$/i;
const CONDITIONS_RE = /^Условия хранения/i;
/** "Сроки годности" column values on the dessert pages: "4 ч", "72 часа". */
const SHELF_LIFE_RE = /^\d+\s*(ч|час|сут)/i;

/** Half of the composition line spacing (14.5 pt), the step of the block offset. */
const HALF_LINE = 7.25;
/** Compositions sit on or below the anchor (blank lines at the top of the cell). */
const COMPOSITION_OFFSETS = [0, 1, 2, 3];
/** Names are centred, except the local sets' long lists, which drift either way. */
const NAME_OFFSETS = [0, 1, -1, 2, -2];
/** Larger than any geometric cost difference seen, smaller than an empty block. */
const UNBALANCED_PENALTY = 10;
/** Farther than this from every anchor, a name-column line is a label, not a name. */
const LABEL_MIN_DISTANCE = 18;

const count = (s: string, ch: string) => s.split(ch).length - 1;

export function toNumber(raw: string): number {
  return Number(raw.replace(/[.,]+/g, '.'));
}

export function parseNutritionTable(all: PdfTextItem[]): ParsedTable {
  const byPage = new Map<number, PdfTextItem[]>();
  for (const it of all) {
    const list = byPage.get(it.page);
    if (list) list.push(it);
    else byPage.set(it.page, [it]);
  }

  const items: SnapshotItem[] = [];
  const skipped: SnapshotIssue[] = [];
  const suspicious: SnapshotIssue[] = [];
  const sections: Record<string, number> = {};
  let layout: Layout | null = null;
  let section = '';

  for (const page of [...byPage.keys()].sort((a, b) => a - b)) {
    const pageItems = byPage.get(page)!;
    const headerP = pageItems.find((i) => HEADER.p.test(i.str));
    let headerY = Infinity;

    if (headerP) {
      const row = pageItems.filter((i) => Math.abs(i.y - headerP.y) < 12);
      const found: Partial<Layout> = {};
      for (const key of Object.keys(HEADER) as Array<keyof typeof HEADER>) {
        if (key === 'name') continue;
        const hit = row.find((i) => HEADER[key].test(i.str));
        if (hit) found[key as keyof Layout] = hit.x;
      }
      if (found.p && found.f && found.c && found.kcal && found.kj && found.mass) {
        layout = { ...(found as Layout), comp: found.comp ?? (found.kj + found.mass) / 2 };
      }
      headerY = headerP.y;
    }
    const title = pageTitle(pageItems);
    if (title) section = title;
    if (!layout) continue;

    const rows = parsePage(pageItems, layout, headerY, LOCAL_SECTION_RE.test(section));
    for (const r of rows) {
      const raw = `${r.name} | ${r.nums.join(' ')} | ${r.composition.slice(0, 60)}`;
      const missing = !r.name
        ? 'no_name'
        : r.p == null || r.f == null || r.c == null || r.kcal == null
          ? 'no_numbers'
          : !r.composition
            ? 'no_composition'
            : null;
      if (missing) {
        skipped.push({ page, reason: missing, raw });
        continue;
      }
      for (const name of LOCAL_SECTION_RE.test(section) ? splitLocalNames(r.nameLines) : [r.name]) {
        const item: SnapshotItem = {
          page,
          section: section || 'Без раздела',
          name,
          protein: r.p!,
          fat: r.f!,
          carbs: r.c!,
          kcal: r.kcal!,
          kj: r.kj,
          composition: r.composition,
          net_weight_g: r.massRaw
            ? Math.round(toNumber(r.massRaw.split('/')[0].replace(/\s*г$/i, '')))
            : null,
          net_weight_raw: r.massRaw,
        };
        const why = suspiciousReason(item);
        if (why) suspicious.push({ page, reason: why, raw });
        items.push(item);
        sections[item.section] = (sections[item.section] ?? 0) + 1;
      }
    }
  }

  return { items, skipped, suspicious, sections, pages: byPage.size };
}

interface RawRow {
  y: number;
  name: string;
  /** Name lines top to bottom, for cells that list several dishes. */
  nameLines: string[];
  nums: string[];
  p: number | null;
  f: number | null;
  c: number | null;
  kcal: number | null;
  kj: number | null;
  composition: string;
  massRaw: string | null;
}

function parsePage(
  pageItems: PdfTextItem[],
  L: Layout,
  headerY: number,
  longNames: boolean,
): RawRow[] {
  const isLabel = (i: PdfTextItem) => Math.abs(i.y - headerY) < 12 && HEADER_WORDS.test(i.str);
  const notes = pageItems.filter((i) => CONDITIONS_RE.test(i.str));
  const isPageBand = (i: PdfTextItem) =>
    i.y >= TITLE_MIN_Y ||
    CONDITIONS_RE.test(i.str) ||
    (/^[a-zа-яё]/.test(i.str) &&
      // The storage note wraps: "…употребить продукцию непосредственно после / получения".
      // On some pages the note is part of the title line and only its tail stands below it.
      (notes.some((n) => i.y > n.y - 25 && i.y < n.y) || i.y > NOTE_TAIL_MIN_Y)) ||
    // A sub-table starting at the foot of a page: its title stands right above its note.
    (i.x < 200 && /^[A-ZА-ЯЁ]/.test(i.str) && notes.some((n) => i.y > n.y && i.y < n.y + 25)) ||
    // Title with the note in one line, below the note ("Горячие (…). Условия хранения …").
    (i.y > NOTE_TAIL_MIN_Y && /Условия хранения/i.test(i.str));
  const content = pageItems.filter((i) => !isLabel(i) && !isPageBand(i) && i.y < headerY + 3);

  const numLeft = L.p - 30;
  const numRight = L.kj + 30;
  const compLeft = Math.min(L.kj + 15, L.comp - 140);
  const massLeft = L.mass - 30;

  const figureAnchors = [
    ...new Set(
      content
        .filter((i) => NUM_RE.test(i.str) && Math.abs(i.x - L.p) < 30 && i.y < headerY - 3)
        .map((i) => i.y),
    ),
  ].sort((a, b) => b - a);
  // A row with a weight but no figures ("Маки сяке запеченный … 140") is a row
  // of its own: without it its name would stick to the neighbour's.
  const weightOnly = [
    ...new Set(
      content
        .filter(
          (i) =>
            i.x >= massLeft &&
            MASS_RE.test(i.str) &&
            i.y < headerY - 3 &&
            !figureAnchors.some((a) => Math.abs(a - i.y) < 6),
        )
        .map((i) => i.y),
    ),
  ];
  const anchors = [...figureAnchors, ...weightOnly].sort((a, b) => b - a);
  if (!anchors.length) return [];

  const nearest = (y: number) => {
    let best = 0;
    for (let k = 1; k < anchors.length; k++) {
      if (Math.abs(anchors[k] - y) < Math.abs(anchors[best] - y)) best = k;
    }
    return best;
  };

  const rows: RawRow[] = anchors.map((y) => ({
    y,
    name: '',
    nameLines: [],
    nums: [],
    p: null,
    f: null,
    c: null,
    kcal: null,
    kj: null,
    composition: '',
    massRaw: null,
  }));
  const nameLines: PdfTextItem[] = [];
  const compLines: PdfTextItem[] = [];
  const cols: Array<[keyof Pick<RawRow, 'p' | 'f' | 'c' | 'kcal' | 'kj'>, number]> = [
    ['p', L.p],
    ['f', L.f],
    ['c', L.c],
    ['kcal', L.kcal],
    ['kj', L.kj],
  ];

  for (const it of content) {
    if (it.x >= massLeft && MASS_RE.test(it.str)) {
      const r = rows[nearest(it.y)];
      r.massRaw ??= it.str.replace(/\s+/g, '');
    } else if (NUM_RE.test(it.str) && it.x >= numLeft && it.x <= numRight) {
      const r = rows[nearest(it.y)];
      const [col] = cols.reduce((b, c) => (Math.abs(c[1] - it.x) < Math.abs(b[1] - it.x) ? c : b));
      if (r[col] == null) r[col] = toNumber(it.str);
      r.nums.push(it.str);
    } else if (it.x < numLeft && it.y < headerY - 3) {
      if (!SHELF_LIFE_RE.test(it.str)) nameLines.push(it);
    } else if (it.x >= compLeft && it.x < massLeft) {
      compLines.push(it);
    }
  }

  // Group labels ("Салаты для БЛ") and stray sub-titles stand apart from every
  // row: a name of up to three lines never reaches that far from its anchor.
  const ownNameLines = longNames
    ? nameLines
    : nameLines.filter((l) => Math.abs(anchors[nearest(l.y)] - l.y) <= LABEL_MIN_DISTANCE);
  splitColumn(ownNameLines, anchors, NAME_OFFSETS, true).forEach((list, k) => {
    rows[k].name = joinLines(list);
    rows[k].nameLines = list.sort((a, b) => b.y - a.y || a.x - b.x).map((i) => i.str);
  });
  // Weight-only rows have no composition: the column is shared by the rows with figures.
  splitColumn(compLines, figureAnchors, COMPOSITION_OFFSETS).forEach((list, k) => {
    rows[anchors.indexOf(figureAnchors[k])].composition = joinLines(list);
  });
  return rows;
}

/** Every page repeats its section title at the very top (y ≈ 530). */
const TITLE_MIN_Y = 525;
/** Below the title only the storage note's wrapped tail reaches this high. */
const NOTE_TAIL_MIN_Y = 505;

/**
 * Section title of a page: the top-most capitalised line near the top that is
 * not the storage note, with the items on its line, cut before the note:
 * "Горячие роллы (запеченные …). Условия хранения при …" → "Горячие роллы (запеченные …)".
 */
function pageTitle(pageItems: PdfTextItem[]): string | null {
  const candidates = pageItems
    .filter(
      (i) =>
        i.y > NOTE_TAIL_MIN_Y &&
        i.x < 200 &&
        /^[A-ZА-ЯЁ]/.test(i.str) &&
        !CONDITIONS_RE.test(i.str),
    )
    .sort((a, b) => b.y - a.y);
  if (!candidates.length) return null;
  const top = candidates[0];
  const text = pageItems
    .filter((i) => Math.abs(i.y - top.y) < 2)
    .sort((a, b) => a.x - b.x)
    .map((i) => i.str)
    .join(' ')
    .split(/\.?\s*Условия хранения/i)[0]
    .replace(/\s+/g, ' ')
    .trim();
  return text || null;
}

/** Sections whose name cell lists several city sets sharing one row of figures. */
const LOCAL_SECTION_RE = /локальн/i;

/**
 * "Сет Белые ночи № 1 Сет Белые ночи № 2" or "Вместо шашлыков (Лобня,
 * Рыбинск, Одинцово), Народный (Москва, …)": outside brackets a comma, a new
 * "Сет", or a capitalised line after a name ending in a number or bracket
 * starts the next dish.
 */
export function splitLocalNames(lines: string[]): string[] {
  const names: string[] = [];
  let current = '';
  let depth = 0;
  const flush = () => {
    const name = current
      .replace(/\s+/g, ' ')
      .replace(/[\s,]+$/, '')
      .trim();
    if (name) names.push(name);
    current = '';
  };
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    // A wrapped line continues the name ("Мой" / "Зеленоград"), unless the name
    // before it is visibly complete: it ends in a number or a closing bracket.
    if (depth === 0 && /^[A-ZА-ЯЁ]/.test(line) && /[\d)]$/.test(current.trim())) flush();
    const text = ` ${line}`;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '(') depth++;
      if (ch === ')') depth = Math.max(0, depth - 1);
      if (depth === 0 && ch === ',') {
        flush();
        continue;
      }
      // "Сет № 1 Сет Самара-городок": every "Сет" starts a dish.
      if (depth === 0 && ch === ' ' && text.startsWith(' Сет ', i) && current.trim()) {
        flush();
        continue;
      }
      current += ch;
    }
  }
  flush();
  return names;
}

/** Lines top to bottom, left to right, joined; hyphenated breaks are kept as written. */
function joinLines(list: PdfTextItem[]): string {
  return list
    .sort((a, b) => b.y - a.y || a.x - b.x)
    .map((i) => i.str)
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.)])/g, '$1')
    .trim();
}

/**
 * Splits a column (names or compositions) into one contiguous block per anchor.
 * Cost of a block: distance of (anchor − block centre) from the nearest allowed
 * multiple of a half line, plus a small charge per step.
 */
export function splitColumn(
  lines: PdfTextItem[],
  anchors: number[],
  offsets: number[],
  /** Names: a block may not start with a lowercase word or a bracket. */
  capitalStart = false,
): PdfTextItem[][] {
  // Lines of one text row (same y) stay together.
  const rowsY = [...new Set(lines.map((l) => l.y))].sort((a, b) => b - a);
  const n = rowsY.length;
  const k = anchors.length;
  const out: PdfTextItem[][] = anchors.map(() => []);
  if (!n) return out;
  if (k === 1) {
    out[0] = lines;
    return out;
  }

  // Bracket balance per text row: a block that ends inside a bracket is cut wrong.
  const delta = rowsY.map((y) =>
    lines.filter((l) => l.y === y).reduce((d, l) => d + count(l.str, '(') - count(l.str, ')'), 0),
  );
  const startsLower = rowsY.map((y) => {
    const first = lines.filter((l) => l.y === y).sort((a, b) => a.x - b.x)[0];
    return /^[(a-zа-яё]/.test(first.str);
  });
  const prefix = [0];
  for (const d of delta) prefix.push(prefix[prefix.length - 1] + d);

  const blockCost = (from: number, to: number, a: number) => {
    // from..to inclusive indexes into rowsY (top to bottom); empty block = from > to
    if (from > to) return 50;
    const centre = (rowsY[from] + rowsY[to]) / 2;
    const residual = a - centre;
    const unbalanced = prefix[to + 1] - prefix[from] !== 0 ? UNBALANCED_PENALTY : 0;
    const badStart = capitalStart && startsLower[from] ? UNBALANCED_PENALTY : 0;
    let best = Infinity;
    for (const m of offsets) {
      best = Math.min(best, Math.abs(residual - m * HALF_LINE) + 0.5 * Math.abs(m));
    }
    return best + unbalanced + badStart;
  };

  // dp[j][i]: best cost of giving the first i text rows to the first j anchors.
  const dp: number[][] = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(Infinity));
  const cut: number[][] = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(0));
  dp[0][0] = 0;
  for (let j = 1; j <= k; j++) {
    for (let i = 0; i <= n; i++) {
      for (let s = 0; s <= i; s++) {
        if (dp[j - 1][s] === Infinity) continue;
        const cost = dp[j - 1][s] + blockCost(s, i - 1, anchors[j - 1]);
        if (cost < dp[j][i]) {
          dp[j][i] = cost;
          cut[j][i] = s;
        }
      }
    }
  }

  let i = n;
  for (let j = k; j >= 1; j--) {
    const s = cut[j][i];
    const ys = new Set(rowsY.slice(s, i));
    out[j - 1] = lines.filter((l) => ys.has(l.y));
    i = s;
  }
  return out;
}

function suspiciousReason(it: SnapshotItem): string | null {
  if (!isCompositionComplete(it.composition)) return 'composition_cut';
  if (it.protein > 100 || it.fat > 100 || it.carbs > 100) return 'macros_over_100g';
  if (it.kcal > 900) return 'kcal_over_900';
  const estimate = 4 * it.protein + 9 * it.fat + 4 * it.carbs;
  if (estimate > 0 && Math.abs(estimate - it.kcal) / it.kcal > 0.35) return 'kcal_mismatch';
  return null;
}
