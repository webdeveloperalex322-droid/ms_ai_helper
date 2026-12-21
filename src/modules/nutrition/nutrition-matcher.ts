/**
 * Catalogue product → nutrition document rows (spec 024, research R4).
 * Shared by the import report and the runtime lookup, so what the operator
 * checks in the report is exactly what the guest gets. Pure, no Nest.
 *
 * A wrong pair shows a guest another dish's figures, which is worse than no
 * pair (the catalogue card is the fallback), so the fuzzy step is strict and
 * an ambiguous best match counts as no match.
 */
import { normalizeCity, normalizeName } from './name-normalizer';

export interface MatchableItem {
  id: string;
  name: string;
  normalized: string;
  sizeCm: number | null;
  inSet: boolean;
  cityMark: string | null;
}

export type MatchMethod = 'exact' | 'fuzzy' | 'alias' | 'none';

export interface MatchResult<T extends MatchableItem = MatchableItem> {
  method: MatchMethod;
  /** 1 for exact and alias, the word overlap for fuzzy, 0 for none. */
  score: number;
  /** Several only when they are size variants of one dish. */
  items: T[];
}

export interface MatchContext {
  cityName?: string | null;
  /** The guest's question: a size named there narrows pizza variants. */
  question?: string | null;
}

export const FUZZY_MIN_SCORE = 0.75;
const TYPO_MIN_LENGTH = 4;
const SIZE_RE = /(\d{2})\s*см(?![а-яё])/i;

export class NutritionMatcher<T extends MatchableItem = MatchableItem> {
  private readonly byKey = new Map<string, T[]>();
  private readonly keyTokens: Array<{ key: string; tokens: string[] }> = [];
  private readonly aliases = new Map<string, string | null>();

  constructor(items: T[], aliases: Record<string, string | null>) {
    for (const it of items) {
      const list = this.byKey.get(it.normalized);
      if (list) list.push(it);
      else this.byKey.set(it.normalized, [it]);
    }
    for (const key of this.byKey.keys()) this.keyTokens.push({ key, tokens: tokensOf(key) });
    for (const [catalogName, docName] of Object.entries(aliases ?? {})) {
      this.aliases.set(aliasKey(catalogName), docName);
    }
  }

  match(productName: string, ctx: MatchContext = {}): MatchResult<T> {
    const none: MatchResult<T> = { method: 'none', score: 0, items: [] };
    const product = normalizeName(productName);
    const size = product.sizeCm ?? sizeFromQuestion(ctx.question);

    const alias = this.aliases.get(aliasKey(productName));
    if (alias === null) return none;
    if (alias !== undefined) {
      const target = normalizeName(alias);
      const rows = (this.byKey.get(target.normalized) ?? []).filter(
        (r) => r.name.trim().toLowerCase() === alias.trim().toLowerCase(),
      );
      const picked = this.pick(rows.length ? rows : (this.byKey.get(target.normalized) ?? []), {
        city: ctx.cityName,
        inSet: product.inSet,
        size: target.sizeCm ?? size,
      });
      return picked.length ? { method: 'alias', score: 1, items: picked } : none;
    }

    const exact = this.byKey.get(product.normalized);
    if (exact) {
      const picked = this.pick(exact, { city: ctx.cityName, inSet: product.inSet, size });
      if (picked.length) return { method: 'exact', score: 1, items: picked };
    }

    const fuzzy = this.bestFuzzy(product.normalized, (key) =>
      this.pick(this.byKey.get(key) ?? [], { city: ctx.cityName, inSet: product.inSet, size }),
    );
    return fuzzy ?? none;
  }

  /** City, "в сет" and size filters over the rows of one dish. */
  private pick(
    rows: T[],
    opts: { city?: string | null; inSet: boolean; size: number | null },
  ): T[] {
    const city = normalizeCity(opts.city);
    const own = city ? rows.filter((r) => cityListed(r.cityMark, city)) : [];
    let list = own.length ? own : rows.filter((r) => !r.cityMark);
    if (!list.length) return [];

    const preferred = list.filter((r) => r.inSet === opts.inSet);
    if (preferred.length) list = preferred;

    if (opts.size != null) {
      const sized = list.filter((r) => r.sizeCm === opts.size);
      if (sized.length) list = sized;
    }

    // One row per size: a dish repeated without a size difference is the same row twice.
    const seen = new Set<string>();
    const out: T[] = [];
    for (const r of [...list].sort((a, b) => (a.sizeCm ?? 0) - (b.sizeCm ?? 0))) {
      const key = String(r.sizeCm ?? '');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(r);
    }
    return out;
  }

  private bestFuzzy(normalized: string, pick: (key: string) => T[]): MatchResult<T> | null {
    const tokens = tokensOf(normalized);
    if (!tokens.length) return null;

    let best: { key: string; score: number } | null = null;
    let tie = false;
    for (const cand of this.keyTokens) {
      if (Math.abs(cand.tokens.length - tokens.length) > 1) continue;
      const score = overlap(tokens, cand.tokens);
      if (score < FUZZY_MIN_SCORE) continue;
      if (!best || score > best.score) {
        best = { key: cand.key, score };
        tie = false;
      } else if (score === best.score) {
        tie = true;
      }
    }
    if (!best || tie) return null;
    const items = pick(best.key);
    return items.length ? { method: 'fuzzy', score: best.score, items } : null;
  }
}

/** "лобня, рыбинск, одинцово" lists several cities; any of them counts. */
function cityListed(mark: string | null, city: string): boolean {
  if (!mark) return false;
  return mark.split(/\s*,\s*/).some((c) => normalizeCity(c) === city);
}

function aliasKey(name: string): string {
  return name.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
}

function sizeFromQuestion(question?: string | null): number | null {
  const m = question?.match(SIZE_RE);
  return m ? Number(m[1]) : null;
}

/** Words that carry meaning: three letters and more, plus numbers ("№ 1"). */
function tokensOf(normalized: string): string[] {
  return normalized.split(' ').filter((w) => w.length >= 3 || /^\d+$/.test(w));
}

function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < TYPO_MIN_LENGTH || b.length < TYPO_MIN_LENGTH) return false;
  if (/\d/.test(a) || /\d/.test(b)) return false;
  return levenshteinAtMostOne(a, b);
}

/** Share of words matched one-to-one, over the longer list. */
function overlap(a: string[], b: string[]): number {
  const used = new Set<number>();
  let hits = 0;
  for (const w of a) {
    const j = b.findIndex((x, idx) => !used.has(idx) && sameWord(w, x));
    if (j >= 0) {
      used.add(j);
      hits++;
    }
  }
  return hits / Math.max(a.length, b.length);
}

function levenshteinAtMostOne(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}
