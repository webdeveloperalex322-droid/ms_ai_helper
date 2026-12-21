/**
 * Wording fixes the model keeps getting wrong however the prompt asks (spec 021): card reasons
 * that repeat the dish name or each other, greetings, "RUB", quick replies that lead nowhere.
 */

/** Present in almost every roll, so they tell one dish from another nothing. */
const FILLER_INGREDIENTS = new Set(['рис', 'нори', 'кунжут', 'рис гохан']);
const MAX_COMPOSITION_ITEMS = 3;
const MAX_COMPOSITION_CHARS = 70;
const MAX_QUICK_REPLIES = 3;
/** The same reason on this many cards says nothing about any of them. */
const REPEATED_REASON_CARDS = 3;

const GENERIC_REASONS = new Set(['подходит под запрос', 'подходит по указанному составу']);

const GREETING =
  /^\s*(привет(ствую)?|здравствуй(те)?|добр(ый|ое|ого)\s+(день|вечер|утро|времени\s+суток))(?![а-яё])\s*[!,.:]*\s*/iu;

/** "Покажи ещё", "другие варианты": every question is answered on its own, there is no next page. */
const MORE = /(^|[^а-яё])ещ[её]([^а-яё]|$)|больше\s+вариантов|другие\s+варианты/iu;
const CHEAPER = /дешевл/iu;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/g, ' ')
    .trim();
}

function capitalize(text: string): string {
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}

/** "69 RUB" → "69 ₽": the catalogue stores the currency code, guests read the sign. */
export function rublesSign(text: string): string {
  return text.replace(/(\d)\s*(RUB|руб\.)(?![a-zа-яё])/giu, '$1 ₽');
}

/**
 * Up to three telling ingredients: "лосось, крем чиз, огурец". Cooking notes after "*", piece
 * counts of the rolls in a set and the rice and nori of every roll are dropped.
 */
export function shortComposition(ingredients: unknown): string | null {
  if (!Array.isArray(ingredients)) return null;

  const items: string[] = [];
  for (const raw of ingredients) {
    if (typeof raw !== 'string') continue;
    const item = raw
      .split(/[*\n]/)[0]
      .replace(/\(?\s*\d+\s*шт\.?\s*\)?/giu, '')
      .replace(/[.\s]+$/u, '')
      .trim()
      .toLowerCase();
    if (!item || FILLER_INGREDIENTS.has(item) || items.includes(item)) continue;
    // Whole items only: the rolls of a set are long, a cut name reads as a typo.
    if (items.length && [...items, item].join(', ').length > MAX_COMPOSITION_CHARS) break;
    items.push(item);
    if (items.length === MAX_COMPOSITION_ITEMS) break;
  }
  return items.length ? items.join(', ') : null;
}

export function compositionReason(composition: string): string {
  return `в составе: ${composition}`;
}

export interface CardForReason {
  name: string;
  reason?: string | null;
  composition?: string | null;
}

/** Name without the leading dish type: "Ролл Острый с курицей" → "острый с курицей". */
function bareName(name: string): string {
  return normalize(name).replace(/^(мини\s+)?(ролл|суши|суп|сет|салат|вок|поке|гункан)\s+/u, '');
}

/**
 * Keeps the model's reason when it tells the dish apart; otherwise puts the composition instead.
 * A reason is useless when it is empty, generic, repeats the name or is shared by three cards.
 */
export function polishReasons<T extends CardForReason>(cards: T[]): T[] {
  const counts = new Map<string, number>();
  for (const card of cards) {
    const key = normalize(card.reason ?? '');
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return cards.map((card) => {
    const reason = (card.reason ?? '').trim();
    const key = normalize(reason);
    const useless =
      !key ||
      GENERIC_REASONS.has(key) ||
      key === normalize(card.name) ||
      key === bareName(card.name) ||
      (counts.get(key) ?? 0) >= Math.min(REPEATED_REASON_CARDS, Math.max(cards.length, 2));

    if (!useless) return { ...card, reason: rublesSign(reason) };
    return card.composition ? { ...card, reason: compositionReason(card.composition) } : card;
  });
}

// The model sometimes quotes the candidate number it was given: "Том Ям (n=6)".
const CANDIDATE_NUMBER = /\s*\(\s*n\s*=\s*\d+\s*\)/gi;

/** Drops an opening greeting and candidate numbers, writes prices with the rouble sign. */
export function polishText(text: string): string {
  const withoutGreeting = text.replace(GREETING, '').replace(CANDIDATE_NUMBER, '');
  return capitalize(rublesSign(withoutGreeting || text).trim());
}

export interface QuickReplyContext {
  /** The guest's own message: offering it back as a next step is pointless. */
  userMessage?: string | null;
  /** Dishes are already shown from the cheapest, "cheaper" has nothing to show. */
  sortedByPrice?: boolean;
}

export function polishQuickReplies(
  replies: readonly unknown[] | undefined,
  context: QuickReplyContext = {},
): string[] {
  const asked = normalize(context.userMessage ?? '');
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of replies ?? []) {
    if (typeof raw !== 'string') continue;
    const reply = capitalize(rublesSign(raw.replace(/\s+/g, ' ').trim()));
    const key = normalize(reply);
    if (!key || seen.has(key) || key === asked) continue;
    if (MORE.test(reply)) continue;
    if (context.sortedByPrice && CHEAPER.test(reply)) continue;
    seen.add(key);
    result.push(reply);
    if (result.length === MAX_QUICK_REPLIES) break;
  }
  return result;
}
