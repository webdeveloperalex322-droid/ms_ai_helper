/**
 * Dish-name normalisation shared by the nutrition import report and the
 * runtime lookup (spec 024, research R4). Pure functions, no Nest.
 *
 * Word boundaries are spaces, never `\b`: in JavaScript `\b` only knows ASCII
 * letters, so `/\bсм\b/` never matches a Cyrillic word.
 */

export interface NormalizedName {
  /** Lowercased name without suffixes, size, piece count, city mark or category prefix. */
  normalized: string;
  /** 23 / 30 / 35 for pizza rows ("Пицца Арабская 30 см"). */
  sizeCm: number | null;
  /** "… в сет": the roll as it comes inside a set. */
  inSet: boolean;
  /** "(Самара)", "Химки)": the row is that city's own recipe. Lowercased. */
  cityMark: string | null;
  /** "3шт", "6 шт": portion size of the catalogue product. */
  pieces: number | null;
}

/** Words in brackets that describe the dish rather than a city. */
const DISH_WORDS_IN_BRACKETS = new Set(['мини', 'острый', 'острая', 'веган', 'veg', 'хот']);

/** Category words the catalogue puts in front of a name and the document does not. */
const CATEGORY_PREFIXES = new Set(['ролл', 'роллы', 'вок', 'суп', 'сет', 'салат']);

const CLASSIC_TAILS = new Set(['классический', 'классическая', 'классика', 'классик']);

const SUFFIX_WORDS = new Set(['см', 'рф']);

export function normalizeName(raw: string): NormalizedName {
  let s = ` ${raw.toLowerCase().replace(/ё/g, 'е')} `;
  let cityMark: string | null = null;

  // Brackets: "(мини)" stays as a word, anything else is a city mark.
  s = s.replace(/\(([^()]*)\)/g, (_m, inner: string) => {
    const word = inner.trim();
    if (!word) return ' ';
    if (DISH_WORDS_IN_BRACKETS.has(word)) return ` ${word} `;
    cityMark ??= word;
    return ' ';
  });
  // A broken bracket in the document: "Сет Мой Химки)".
  s = s.replace(/\s([^\s()]+)\)\s*$/, (_m, word: string) => {
    cityMark ??= word;
    return ' ';
  });

  s = s.replace(/[«»"“”„'`№.,!?:;()/\\+]/g, ' ').replace(/-/g, ' ');

  let sizeCm: number | null = null;
  s = s.replace(/\s(\d{2})\s*см(?=\s)/g, (_m, n: string) => {
    sizeCm ??= Number(n);
    return ' ';
  });

  let pieces: number | null = null;
  s = s.replace(/\s(\d{1,3})\s*шт(?=\s)/g, (_m, n: string) => {
    pieces ??= Number(n);
    return ' ';
  });

  let inSet = false;
  s = s.replace(/\sв\sсет(?=\s)/g, () => {
    inSet = true;
    return ' ';
  });

  let words = s
    .split(/\s+/)
    .filter(Boolean)
    .filter((w) => !SUFFIX_WORDS.has(w));

  if (words.length > 1 && CATEGORY_PREFIXES.has(words[0])) words = words.slice(1);
  if (words.length > 1 && CLASSIC_TAILS.has(words[words.length - 1])) words = words.slice(0, -1);

  return { normalized: words.join(' '), sizeCm, inSet, cityMark, pieces };
}

/** Lowercased city name with ё folded, comparable to `cityMark`. */
export function normalizeCity(name: string | null | undefined): string | null {
  const s = name?.trim().toLowerCase().replace(/ё/g, 'е');
  return s ? s : null;
}
