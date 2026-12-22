/**
 * Decides whether a product contains something the guest asked to leave out (spec 013).
 *
 * "No fish" is often an allergy, so the rules err on the safe side: a group name covers every
 * way the menu spells its members, a set is judged by the rolls it is made of, and an unknown
 * composition counts as a violation.
 */

export interface ProductComposition {
  name?: string | null;
  ingredients: unknown;
  allergens: unknown;
  /** Composition from the nutrition reference (spec 026), for concepts that read it. */
  reference?: { text: string; complete: boolean } | null;
}

const SALMON = ['лосос', 'сяке', 'семг'];
const EEL = ['угор', 'угр', 'унаги'];
const TUNA = ['тунец', 'тунц'];
const CAVIAR = ['икр', 'масаг', 'тобик'];
// Tom yam paste is normally made with shrimp.
const SHRIMP = ['креветк', 'креветоч', 'эби', 'том ям', 'ракообразн'];
// The menu's "краб-микс" is surimi: white fish flavoured as crab.
const CRAB = ['краб', 'сурими', 'ракообразн'];
// Tom yam paste, miso broth and oyster sauce normally contain fish or shellfish. They stay here
// until the kitchen confirms otherwise (spec 013, Assumptions).
const BROTHS = ['том ям', 'мисо', 'бонито', 'даси'];

const FISH = [
  'рыб',
  ...SALMON,
  ...EEL,
  ...TUNA,
  ...CAVIAR,
  ...CRAB,
  ...BROTHS,
  'форел',
  // Full forms: the bare stem would also match "кетчуп".
  'кета',
  'кеты',
  'кету',
  'кетой',
  'кете',
  'скумбри',
  'окун',
  'сибас',
  'дорад',
  'треск',
  'анчоус',
];

const SEAFOOD = [
  'морепродукт',
  'ракообразн',
  'моллюск',
  ...SHRIMP,
  ...CRAB,
  ...BROTHS,
  'кальмар',
  'осьминог',
  'миди',
  'гребеш',
  'устри',
  'устричн',
  'омар',
  'лангуст',
];

/**
 * Sauces whose composition the catalogue does not disclose; Caesar often has anchovies, the rest
 * may carry roe. Excluded for an allergy only, until the kitchen confirms what is in them.
 */
const UNDISCLOSED_SAUCES = ['цезар', 'монако', 'спайси', 'лава', 'оливье'];

export type Diet = 'vegetarian' | 'vegan' | 'pregnancy';

const MEAT = [
  'мяс',
  'курин',
  'куриц',
  'курочк',
  'цыпл',
  'чикен',
  'наггетс',
  'бекон',
  'говя',
  'свин',
  'телят',
  'баран',
  'ветчин',
  'колбас',
  'пепперони',
  'салями',
  'индейк',
  'утк',
  'утин',
];
const ANIMAL_PRODUCTS = [
  'сыр',
  'чиз',
  'пармезан',
  'моцарел',
  'сливк',
  'сливоч',
  'молок',
  'молоч',
  'яйц',
  'яич',
  'тамаго',
  'омлет',
  'майонез',
  'мед',
  'кляр',
  'панировоч',
];
/** "Фирменный десерт" stands in the menu instead of a composition. */
const UNDISCLOSED_DISH = ['фирменн'];

const NO_FISH = [...FISH, ...SEAFOOD, ...UNDISCLOSED_SAUCES];
const DIETS: Record<Diet, string[]> = {
  // No way to tell raw fish from cooked by the composition, so all of it goes.
  pregnancy: [...NO_FISH, ...UNDISCLOSED_DISH],
  vegetarian: [...NO_FISH, ...MEAT, ...UNDISCLOSED_DISH],
  vegan: [...NO_FISH, ...MEAT, ...ANIMAL_PRODUCTS, ...UNDISCLOSED_DISH],
};

/**
 * Gluten markers (spec 026, research R4), matched at the start of a word. They read both the
 * catalogue and the reference, whose compositions spell out sub-components ("сурими (... крахмал
 * пшеничный ...)", "пш.мука"). Avoided on purpose: "рож" (камедь рожкового дерева), "печень"
 * (печень трески), a bare "соев" (soy lecithin carries no gluten).
 */
const SOY_SAUCE_PHRASES = [
  'соевый соус',
  'соевого соус',
  'соевым соус',
  'соус соевый',
  'соуса соевого',
  'соусом соевым',
];
const GLUTEN = [
  // wheat and its products
  'пш',
  'мук',
  'глютен',
  'клейковин',
  // other grains
  'ячмен',
  'ржан',
  'рожь',
  'ржи',
  'овсян',
  'овес',
  'солод',
  'манн',
  'манк',
  // batter and breading
  'кляр',
  'темпур',
  'панир',
  'панко',
  'сухар',
  'тест',
  // dough products
  'лапш',
  'удон',
  'рамен',
  'тортиль',
  'лепеш',
  'хлеб',
  'булк',
  'бисквит',
  'печенье',
  'печенья',
  'вафл',
  'крутон',
  'гренк',
  // sauces made on soy sauce
  ...SOY_SAUCE_PHRASES,
  'унаги',
  'терияк',
  'яки',
  'соус вок',
  'барбекю',
  // miso soups are made on soy sauce, gochujang on wheat (reference, 2026-12-22)
  'мисо',
  'табаджан',
  'кочхуджан',
  // other
  'чука',
  'краб',
  'сурими',
  'наггетс',
  'сырные палочк',
  'шаурм',
];
/**
 * Undisclosed composition: without a complete reference composition any sauce of the catalogue
 * ("спайси соус", "Соус Сырный") and "Фирменный десерт" (cheesecakes on shortbread) count as
 * containing gluten (owner decision 2026-12-22).
 */
const GLUTEN_UNDISCLOSED_SAUCES = [
  ...UNDISCLOSED_SAUCES,
  'соус',
  'замес',
  'японск',
  'гамадари',
  'неаполитанск',
  ...UNDISCLOSED_DISH,
];
const SOY = ['соев', 'соя', 'сои', 'сою', 'унаги', 'терияк', 'яки', 'соус вок', 'чука'];

/**
 * Soy sauce portions packed with an order ("Соус соевый(35г) - 2шт"): not part of the recipe, so
 * they do not exclude a dish (spec 026, FR-008).
 */
const SOY_PACKET =
  /(?:соус\s+соев\p{L}*|соев\p{L}*\s+соус\p{L}*)\s*\(\s*\d+\s*(?:г|гр)\.?\s*\)\s*[-–—]?\s*\d+\s*шт\.?/gu;

function withoutPackets(text: string): string {
  return text.replace(SOY_PACKET, ' ');
}

/** Whether soy sauce comes packed with the dish (spec 026, FR-009). */
export function hasSoyPacket(ingredients: unknown): boolean {
  return strings(ingredients).some((text) => withoutPackets(text) !== text);
}

interface Concept {
  label: string;
  /** Tested against the start of every word of the requested exclusion. */
  trigger: RegExp;
  stems: string[];
  /** Also read the reference composition (spec 026). */
  reference?: boolean;
  /** Undisclosed sauces that count as a match without a complete reference composition. */
  undisclosed?: string[];
}

const CONCEPTS: Concept[] = [
  { label: 'рыба', trigger: /^рыб/, stems: FISH },
  { label: 'морепродукты', trigger: /^(морепродукт|морск|ракообразн|моллюск)/, stems: SEAFOOD },
  { label: 'лосось', trigger: /^(лосос|семг|сяке)/, stems: SALMON },
  { label: 'угорь', trigger: /^(угор|угр|унаги)/, stems: EEL },
  { label: 'тунец', trigger: /^(тунец|тунц)/, stems: TUNA },
  { label: 'икра', trigger: /^(икр|масаг|тобик)/, stems: CAVIAR },
  { label: 'креветка', trigger: /^(креветк|креветок|эби)/, stems: SHRIMP },
  { label: 'краб', trigger: /^(краб|сурими)/, stems: CRAB },
  {
    label: 'глютен',
    trigger: /^(глютен|безглютен|клейковин|целиаки|пшениц|пшеничн|gluten)/,
    stems: GLUTEN,
    reference: true,
    undisclosed: GLUTEN_UNDISCLOSED_SAUCES,
  },
  { label: 'соевый соус', trigger: /^(соев|со[яию]$)/, stems: SOY, reference: true },
];

export const GLUTEN_CONCEPT = 'глютен';

/** Whether an exclusion reads the reference composition, so the reference must be attached. */
export function needsReference(terms: readonly string[] | null | undefined): boolean {
  return (terms ?? []).some((term) => conceptsFor(term).some((concept) => concept.reference));
}

/** Whether gluten is among the exclusions (spec 026): it brings the allergy wording along. */
export function excludesGluten(terms: readonly string[] | null | undefined): boolean {
  return (terms ?? []).some((term) =>
    conceptsFor(term).some((concept) => concept.label === GLUTEN_CONCEPT),
  );
}

const COUNTED_PIECE = /\d+\s*ш[тьc]/;
const DISH_PREFIX = /^(мини\s+)?(ролл|сет|суши|гункан|онигири|трайфл|кесадилья|вок|салат|суп)\s/;
const CONDIMENT = /^(соус|имбирь|васаби|палочки)/;

type Verdict = 'match' | 'clean' | 'unknown';

/** Normalised dish name -> compositions of the products carrying it. */
export type CompositionIndex = Map<string, ProductComposition[]>;

function lower(value: string): string {
  return value.toLowerCase().replace(/ё/g, 'е').trim();
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string').map(lower)
    : [];
}

function words(value: string): string[] {
  return lower(value)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function conceptsFor(term: string) {
  const termWords = words(term);
  return CONCEPTS.filter(({ trigger }) => termWords.some((w) => trigger.test(w)));
}

/** Names of the dictionary concepts mentioned in the text, e.g. "креветок" -> "креветка". */
export function exclusionConcepts(text: string): string[] {
  return conceptsFor(text).map(({ label }) => label);
}

/** Whether the dictionary knows how the menu spells this exclusion. */
export function isRecognisedExclusion(term: string): boolean {
  return conceptsFor(term).length > 0;
}

/** Canonical dish name: no piece counts, weights, punctuation or the word "ролл". */
function dishKey(name: string): string {
  const bare = lower(name)
    .replace(/\([^)]*\)?/g, ' ')
    .replace(/\d+\s*(шт|шь|гр|г)\.?/g, ' ')
    .replace(/\bhot\b/g, 'хот');

  return words(bare)
    .filter((word) => word !== 'ролл')
    .join(' ');
}

/** Dishes a product is made of, e.g. the rolls listed in the composition of a set. */
function componentKeys(product: ProductComposition): string[] {
  return strings(product.ingredients)
    .flatMap((entry) => entry.split(/\n|\.\s+/))
    .map((piece) => piece.trim())
    .filter(
      (piece) =>
        !CONDIMENT.test(piece) && (COUNTED_PIECE.test(piece) || DISH_PREFIX.test(`${piece} `)),
    )
    .map(dishKey)
    .filter(Boolean);
}

export function hasCompositeEntry(product: ProductComposition): boolean {
  return componentKeys(product).length > 0;
}

export function buildCompositionIndex(products: ProductComposition[]): CompositionIndex {
  const index: CompositionIndex = new Map();
  for (const product of products) {
    const key = dishKey(product.name ?? '');
    if (!key) continue;
    index.set(key, [...(index.get(key) ?? []), product]);
  }
  return index;
}

/** Exact name first, then products whose name contains every word of the component. */
function findComponent(key: string, index: CompositionIndex): ProductComposition[] {
  const exact = index.get(key);
  if (exact) return exact;

  const wanted = key.split(' ');
  return [...index.entries()]
    .filter(([candidate]) => {
      const available = new Set(candidate.split(' '));
      return wanted.every((word) => available.has(word));
    })
    .flatMap(([, products]) => products);
}

/** Products behind the rolls listed in a set; empty for an ordinary dish. */
export function componentsOf(
  product: ProductComposition,
  index: CompositionIndex,
): ProductComposition[] {
  return componentKeys(product).flatMap((key) => findComponent(key, index));
}

/** Text check of one product: its name, ingredients and allergens. */
function checkOwnText(product: ProductComposition, matches: (text: string) => boolean): Verdict {
  const ingredients = strings(product.ingredients).map(withoutPackets);
  const texts = [lower(product.name ?? ''), ...ingredients, ...strings(product.allergens)];

  if (texts.some(matches)) return 'match';
  return ingredients.length ? 'clean' : 'unknown';
}

/**
 * Catalogue and reference together (spec 026, research R2): a marker in either one is a match.
 * A complete reference composition settles the rest; without it, the catalogue decides and a
 * sauce of undisclosed composition counts as a match. A cut reference proves nothing.
 */
function checkWithReference(
  product: ProductComposition,
  matches: (text: string) => boolean,
  undisclosed: string[],
): Verdict {
  const own = checkOwnText(product, matches);
  if (own === 'match') return 'match';

  const reference = product.reference;
  if (reference && matches(lower(reference.text))) return 'match';
  if (reference?.complete && reference.text.trim()) return 'clean';

  if (own === 'clean' && undisclosed.length) {
    const hidden = checkOwnText(product, (text) => startsAnyWord(text, undisclosed));
    if (hidden === 'match') return 'match';
  }
  return own;
}

function startsAnyWord(text: string, stems: string[]): boolean {
  const padded = ` ${words(text).join(' ')}`;
  return stems.some((stem) => padded.includes(` ${stem}`));
}

/**
 * Whether the product must be dropped for the requested exclusions. Without `index` the rolls of
 * a set are not looked up and only the product's own text is checked. `allergy` also rejects
 * sauces of undisclosed composition.
 */
export function violatesExclusions(
  product: ProductComposition,
  exclusions: string[],
  index?: CompositionIndex,
  { allergy = false }: { allergy?: boolean } = {},
): boolean {
  const components = index ? componentKeys(product) : [];

  return exclusions.some((raw) => {
    const term = lower(raw);
    if (!term) return false;

    const concepts = conceptsFor(term);
    const stems = concepts.flatMap((concept) => concept.stems);
    const isConcept = stems.length > 0;
    const readsReference = concepts.some((concept) => concept.reference);
    const undisclosed = concepts.flatMap((concept) => concept.undisclosed ?? []);
    if (isConcept && allergy) {
      if (!readsReference) stems.push(...UNDISCLOSED_SAUCES);
      else if (!undisclosed.length) undisclosed.push(...UNDISCLOSED_SAUCES);
    }
    // Terms outside the dictionary keep the substring rule of ADR-016.
    const matches = isConcept
      ? (text: string) => startsAnyWord(text, stems)
      : (text: string) => text.includes(term);
    const check = (item: ProductComposition) =>
      readsReference ? checkWithReference(item, matches, undisclosed) : checkOwnText(item, matches);

    const isViolation = (verdict: Verdict) =>
      verdict === 'match' || (verdict === 'unknown' && isConcept);

    if (isViolation(check(product))) return true;

    return components.some((key) => {
      const found = findComponent(key, index!);
      if (!found.length) return isConcept;
      return found.some((component) => isViolation(check(component)));
    });
  });
}

/** Whether the product, or any dish of a set, does not fit the diet. Unknown counts as "no". */
export function violatesDiet(
  product: ProductComposition,
  diet: Diet,
  index?: CompositionIndex,
): boolean {
  const matches = (text: string) => startsAnyWord(text, DIETS[diet]);
  const fits = (item: ProductComposition) => checkOwnText(item, matches) === 'clean';
  if (!fits(product)) return true;

  return (index ? componentKeys(product) : []).some((key) => {
    const found = findComponent(key, index!);
    return !found.length || !found.every(fits);
  });
}
