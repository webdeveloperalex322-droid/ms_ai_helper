import type {
  CandidateNutrition,
  NutritionVariant,
  ProductCandidate,
} from '../providers/llm.provider.interface';
import type {
  NutritionDocumentInfo,
  NutritionItem,
  NutritionMatch,
} from '../../nutrition/services/nutrition-reference.service';

/**
 * Nutrition answers (spec 024, contracts/nutrition-answer.md): which questions
 * use the reference, what the model sees, and the wording the code adds — the
 * date and source suffix, the link to the document and the deterministic
 * template used when the model is late or quotes a number it was not given.
 */

/** Candidates that get figures attached; the rest of the shortlist goes as before. */
export const NUTRITION_CANDIDATES = 5;
/** Composition sent to the model per variant. */
export const COMPOSITION_MAX_CHARS = 600;
export const NUTRITION_DOCUMENT_TITLE = 'Калорийность и состав';

const NUTRITION_WORDS_RE =
  /калори|ккал|кбжу|(?:^|[^а-яё])бжу|белк|жир(?:ы|а|ов|у|ом|ах)?(?:[^а-яё]|$)|углевод|состав(?!ь|и[тш]|л[юяиеё])|из чего|что входит|что внутри|ингредиент|глутамат|сколько грамм|сколько весит|вес порции|масса порции|пищев\S* ценност/i;
// "есть ли кинза в Том Яме", "добавляют ли кунжут в ролл": an ingredient inside a dish.
// "есть ли у вас роллы в темпуре" asks for dishes, not for their composition.
const INGREDIENT_QUESTION_RE =
  /(?:есть ли|добавля\S* ли|кладут ли|содерж\S* ли|входит ли|присутству\S* ли)\s+(?!у вас|в наличии|в меню)[^?,.]{1,40}?\s(?:в|во)\s+\S/i;

export function isNutritionQuestion(message: string | undefined, intent?: string): boolean {
  if (intent === 'nutrition_question') return true;
  if (!message) return false;
  return NUTRITION_WORDS_RE.test(message) || INGREDIENT_QUESTION_RE.test(message);
}

// "роллы до 300 ккал", "что-нибудь низкокалорийное", "самое лёгкое": picking by calories,
// which stays on the catalogue (FR-013) even when the parser set no calories_max.
const CALORIE_PICKING_RE =
  /(?:до|не более|не больше|меньше|менее|ниже|максимум|макс\.?)\s*\d+\s*(?:ккал|кал(?![а-яё])|калори)|низкокалор|малокалор|наименее калор|мало калори|меньше (?:всего )?калори|минимум калори|минимальн\S* калори|низк\S* калорийн|сам\S* (?:лёгк|легк|низкокал|некалор)/i;

export function isCaloriePicking(message: string | undefined): boolean {
  return !!message && CALORIE_PICKING_RE.test(message);
}

/** Composition questions get the date caveat even when no figure is named. */
export function isCompositionQuestion(message: string | undefined): boolean {
  if (!message) return false;
  return (
    /состав(?!ь|и[тш]|л[юяиеё])|из чего|что входит|что внутри|ингредиент|глутамат/i.test(message) ||
    INGREDIENT_QUESTION_RE.test(message)
  );
}

/** Candidates to look up: dishes the guest named first, then the shortlist order. */
export function nutritionTargets(
  candidates: ProductCandidate[],
  mentions: string[] | undefined,
  limit = NUTRITION_CANDIDATES,
): ProductCandidate[] {
  const wanted = (mentions ?? []).map((m) => m.trim().toLowerCase()).filter(Boolean);
  const named = wanted.length
    ? candidates.filter((c) => wanted.some((m) => c.name.toLowerCase().includes(m)))
    : [];
  const rest = candidates.filter((c) => !named.includes(c));
  return [...named, ...rest].slice(0, limit);
}

function variantLabel(item: NutritionItem): string | undefined {
  const parts: string[] = [];
  if (item.sizeCm) parts.push(`${item.sizeCm} см`);
  if (item.inSet) parts.push('в сет');
  return parts.length ? parts.join(', ') : undefined;
}

/**
 * Cuts a composition to `max` characters at a comma. When the question names
 * an ingredient found past the cut, the fragment around it is sent instead, so
 * "есть ли кунжут" is answered from the text that holds the word.
 */
export function trimComposition(
  composition: string,
  question?: string,
  max = COMPOSITION_MAX_CHARS,
): string {
  const text = composition.trim();
  if (text.length <= max) return text;

  const lower = text.toLowerCase();
  const words = (question ?? '')
    .toLowerCase()
    .split(/[^а-яёa-z]+/)
    .filter((w) => w.length >= 4)
    .map((w) => w.slice(0, Math.max(4, w.length - 2)));
  const hit = words
    .map((w) => lower.indexOf(w))
    .filter((i) => i >= 0)
    .sort((a, b) => a - b)
    .find((i) => i > max - 40);

  if (hit === undefined) {
    const cut = text.lastIndexOf(',', max);
    return `${text.slice(0, cut > max / 2 ? cut : max).trimEnd()}…`;
  }

  const from = Math.max(0, text.lastIndexOf(',', Math.max(0, hit - max / 2)) + 1);
  const toComma = text.indexOf(',', Math.min(text.length, from + max - 2));
  const to = toComma > 0 && toComma - from <= max ? toComma : Math.min(text.length, from + max - 2);
  return `…${text.slice(from, to).trim()}${to < text.length ? '…' : ''}`;
}

/** What the model gets for one candidate; undefined when there are no figures anywhere. */
export function toCandidateNutrition(
  match: NutritionMatch | undefined,
  question?: string,
): CandidateNutrition | undefined {
  if (!match || match.source === 'none') return undefined;

  if (match.source === 'reference') {
    return {
      source: 'reference',
      variants: match.items.map((item) => ({
        label: variantLabel(item),
        kcal: item.kcal,
        protein: item.protein,
        fat: item.fat,
        carbs: item.carbs,
        net_weight_g: item.netWeightG ?? undefined,
        composition: item.composition ? trimComposition(item.composition, question) : undefined,
        composition_complete: item.compositionComplete,
      })),
    };
  }

  const c = match.catalog;
  if (!c?.kcal) return undefined;
  return {
    source: 'catalog',
    variants: [
      {
        kcal: c.kcal,
        protein: c.protein,
        fat: c.fat,
        carbs: c.carbs,
        net_weight_g: c.weight,
      },
    ],
  };
}

/** "5,7", "74", "12,5": decimal comma, no trailing zeros. */
export function formatFigure(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return String(rounded).replace('.', ',');
}

/** "17.01.2024" from "2024-01-17". */
export function formatDocumentDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : date;
}

export const referenceSuffix = (doc: NutritionDocumentInfo) =>
  `КБЖУ и состав — по справочнику сети на ${formatDocumentDate(doc.date)}.`;
export const CATALOG_SUFFIX = 'Калорийность указана по карточке товара.';
export const noDataText = (phone: string) =>
  `Данных о калорийности этого блюда у нас нет. Состав и пищевую ценность можно уточнить по телефону ${phone}.`;

function variantLine(name: string, v: NutritionVariant): string {
  const title = v.label ? `${name} (${v.label})` : name;
  const parts = [`${formatFigure(v.kcal)} ккал на 100 г`];
  if (v.protein !== undefined) parts.push(`белки ${formatFigure(v.protein)} г`);
  if (v.fat !== undefined) parts.push(`жиры ${formatFigure(v.fat)} г`);
  if (v.carbs !== undefined) parts.push(`углеводы ${formatFigure(v.carbs)} г`);
  if (v.net_weight_g) parts.push(`порция ${v.net_weight_g} г`);
  return `${title}: ${parts.join(', ')}.`;
}

/** Deterministic answer from the figures: LLM timeout or a failed number check. */
export function nutritionTemplate(
  entries: Array<{ name: string; nutrition?: CandidateNutrition }>,
  phone: string,
  max = 3,
): string {
  const lines = entries
    .filter((e) => e.nutrition)
    .slice(0, max)
    .flatMap((e) => e.nutrition!.variants.map((v) => variantLine(e.name, v)));
  return lines.length ? lines.join('\n') : noDataText(phone);
}

// A number followed by a unit, or following a nutrient word: "74 ккал", "5,7 г", "белки 5,7".
const NUMBER_WITH_UNIT_RE = /(\d+(?:[.,]\d+)?)\s*(?:ккал|кдж|кал(?![а-яё])|г(?![а-яё]))/gi;
const NUMBER_AFTER_NUTRIENT_RE =
  /(?:белк|жир|углевод|калорийност)[а-яё]*\s*(?:[—:–-]\s*|составля\S*\s+|около\s+|примерно\s+)?(\d+(?:[.,]\d+)?)/gi;

/**
 * FR-007: every figure the reply quotes must come from the figures sent to the
 * model — a per-100 g value, a portion weight, or a value recalculated for the
 * portion and rounded to 1 or 0,1. Returns false when the reply has a stranger.
 */
export function checkNutritionNumbers(reply: string, nutritions: CandidateNutrition[]): boolean {
  const allowed = new Set<number>([100]);
  const add = (v: number | undefined) => {
    if (v === undefined || !Number.isFinite(v)) return;
    allowed.add(Math.round(v * 10) / 10);
    allowed.add(Math.round(v));
  };

  for (const n of nutritions) {
    for (const v of n.variants) {
      const values = [v.kcal, v.protein, v.fat, v.carbs];
      values.forEach(add);
      add(v.kcal * 4.184);
      if (v.net_weight_g) {
        add(v.net_weight_g);
        values.forEach((x) => x !== undefined && add((x * v.net_weight_g!) / 100));
      }
      if (v.label) {
        const size = /(\d+)\s*см/.exec(v.label);
        if (size) add(Number(size[1]));
      }
    }
  }

  const quoted: number[] = [];
  for (const re of [NUMBER_WITH_UNIT_RE, NUMBER_AFTER_NUTRIENT_RE]) {
    for (const m of reply.matchAll(re)) quoted.push(Number(m[1].replace(',', '.')));
  }
  return quoted.every((q) => allowed.has(Math.round(q * 10) / 10));
}

export interface NutritionNoticeInput {
  /** Matches of the products the answer is about (selected cards first). */
  matches: NutritionMatch[];
  doc: NutritionDocumentInfo | null;
  phone: string;
}

/**
 * Appends the source suffixes and the link to the document (code, not the
 * model, writes them): reference figures → date of the document; catalogue
 * figures → "по карточке товара"; nothing anywhere → no-data text and phone.
 */
export function withNutritionNotice<
  T extends { reply_text: string; actions: Array<Record<string, unknown>> },
>(answer: T, input: NutritionNoticeInput): T {
  const sources = new Set(input.matches.map((m) => m.source));
  const hasCatalogFigures = input.matches.some((m) => m.source === 'catalog' && m.catalog?.kcal);
  const suffixes: string[] = [];

  if (sources.has('reference') && input.doc) suffixes.push(referenceSuffix(input.doc));
  if (hasCatalogFigures) suffixes.push(CATALOG_SUFFIX);
  const noData = suffixes.length === 0;
  if (noData && !answer.reply_text.includes(input.phone)) suffixes.push(noDataText(input.phone));

  const link = input.doc
    ? [{ type: 'open_url', url: input.doc.sourceUrl, title: NUTRITION_DOCUMENT_TITLE }]
    : [];
  const showLink = input.doc && (sources.has('reference') || noData);

  const text = answer.reply_text.trim();
  return {
    ...answer,
    reply_text: suffixes.length ? `${text}\n\n${suffixes.join(' ')}` : text,
    actions: showLink ? [...answer.actions, ...link] : answer.actions,
  };
}
