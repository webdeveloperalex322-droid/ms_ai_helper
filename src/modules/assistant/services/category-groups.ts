/**
 * Groups of dishes a suggestion draws from, e.g. "Добавь что-нибудь горячее": soups, wok,
 * hot starters, baked rolls (spec 027). They sit in `payload.category_groups`, not in `slots`:
 * the slots reach the model as the guest's constraints, and a list of groups there reads as
 * "the guest asked for soup" — which is how "Супов в этой подборке нет" got into an answer.
 */
export interface CategoryGroup {
  /** Shown to the model and in logs: "супы", "ВОК". */
  label: string;
  /** Menu section by name or slug, resolved like a single suggestion category. */
  category?: string;
  /** Word stems: a dish belongs to the group if a word of its name starts with one of them. */
  name_words?: string[];
}

export function parseCategoryGroups(payload: unknown): CategoryGroup[] {
  const raw = (payload as { category_groups?: unknown } | null)?.category_groups;
  if (!Array.isArray(raw)) return [];

  const groups: CategoryGroup[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const { label, category, name_words } = entry as Record<string, unknown>;
    if (typeof label !== 'string' || !label.trim()) continue;

    const words = Array.isArray(name_words)
      ? name_words
          .filter((w): w is string => typeof w === 'string')
          .map((w) => w.trim())
          .filter(Boolean)
      : [];
    const section = typeof category === 'string' && category.trim() ? category.trim() : undefined;
    if (!section && !words.length) continue;

    groups.push({
      label: label.trim(),
      ...(section ? { category: section } : {}),
      ...(words.length ? { name_words: words } : {}),
    });
  }
  return groups;
}

/**
 * Takes the groups in turn until `limit`: equal shares, and the places of an empty or small
 * group go to the others. A dish found in two groups counts once, for the group that came first.
 */
export function interleaveGroups<T>(
  groups: T[][],
  limit: number,
  idOf: (item: T) => string,
): Array<{ item: T; group: number }> {
  const result: Array<{ item: T; group: number }> = [];
  const taken = new Set<string>();
  const cursors = groups.map(() => 0);

  let progressed = true;
  while (result.length < limit && progressed) {
    progressed = false;
    for (let g = 0; g < groups.length && result.length < limit; g++) {
      while (cursors[g] < groups[g].length) {
        const item = groups[g][cursors[g]++];
        const id = idOf(item);
        if (taken.has(id)) continue;
        taken.add(id);
        result.push({ item, group: g });
        progressed = true;
        break;
      }
    }
  }
  return result;
}

/** How a suggestion with category groups answers (spec 029); set in «Правила ответов». */
export interface GroupLimits {
  /** Sections at least, when the shortlist has that many. */
  minGroups: number;
  /** Sections at most. */
  maxGroups: number;
  /** Dishes per section at most. */
  perGroup: number;
}

export const DEFAULT_GROUP_LIMITS: GroupLimits = { minGroups: 4, maxGroups: 5, perGroup: 6 };

/**
 * Brings the model's pick for a grouped suggestion to the limits (spec 029, replaces FR-010 of
 * spec 027): sections in the order the model picked them, past `maxGroups` dropped; while there
 * are fewer than `minGroups`, the next sections by shortlist rank are added; each section keeps
 * the model's first picks up to `perGroup` and is filled with the best shortlist dishes of that
 * section. No dish twice; only shortlist dishes, so every catalogue filter already holds.
 */
export function applyGroupLimits<T extends { product_id: string; reason: string }>(
  selected: T[],
  shortlist: Array<{ product_id: string; group?: string }>,
  limits: GroupLimits,
): Array<T | { product_id: string; reason: string }> {
  const groupOf = new Map(
    shortlist.filter((c) => c.group).map((c) => [c.product_id, c.group!] as const),
  );
  if (!selected.length || !groupOf.size) return selected;

  const perGroup = Math.max(1, limits.perGroup);
  const maxGroups = Math.max(1, limits.maxGroups);
  const minGroups = Math.min(Math.max(1, limits.minGroups), maxGroups);

  const order: string[] = [];
  const picks = new Map<string, Array<T | { product_id: string; reason: string }>>();
  const taken = new Set<string>();
  const ungrouped: T[] = [];

  for (const item of selected) {
    if (taken.has(item.product_id)) continue;
    const group = groupOf.get(item.product_id);
    if (!group) {
      taken.add(item.product_id);
      ungrouped.push(item);
      continue;
    }
    if (!picks.has(group)) {
      if (order.length >= maxGroups) continue;
      order.push(group);
      picks.set(group, []);
    }
    const list = picks.get(group)!;
    if (list.length >= perGroup) continue;
    list.push(item);
    taken.add(item.product_id);
  }

  for (const candidate of shortlist) {
    if (order.length >= minGroups) break;
    const group = candidate.group;
    if (group && !picks.has(group)) {
      order.push(group);
      picks.set(group, []);
    }
  }

  for (const candidate of shortlist) {
    const group = candidate.group;
    if (!group || taken.has(candidate.product_id)) continue;
    const list = picks.get(group);
    if (!list || list.length >= perGroup) continue;
    list.push({ product_id: candidate.product_id, reason: group });
    taken.add(candidate.product_id);
  }

  return [...order.flatMap((group) => picks.get(group)!), ...ungrouped];
}

const fold = (value: string) => value.toLowerCase().replace(/ё/g, 'е');

/** "горячее", "горячие блюда", "горяченького"; not the support line. */
const HOT_FOOD = /(?:^|[^\p{L}])горяч/u;
const NOT_FOOD = /горяч\p{L}*\s+лини/u;

/** Words that start a refusal: "без супов", "кроме вока", "не хочу роллы", "убери закуски". */
const REFUSAL_START = /^(?:без|кроме|не|исключи\p{L}*|убери\p{L}*)$/u;
/** Verbs a "не" brings along: "не хочу", "не надо". */
const REFUSAL_VERB =
  /^(?:хочу|хотим|хочется|надо|нужно|нужен|нужны|люблю|любим|предлагай|показывай)$/u;
/** What a refusal lists goes on across these. */
const LIST_JOINERS = new Set(['и', 'или', 'ни', ',']);
/** A new thought: what follows is no longer refused. */
const REFUSAL_END = /^(?:а|но|зато|только|хочу|покажи|посоветуй|подбери|предложи|добавь|[.!?;])$/u;

/** "роллы" → "рол", "закуски" → "закус", "супы" → "суп": enough to meet "роллов", "закусок". */
function stem(word: string): string {
  if (word.length >= 5) return word.slice(0, -2);
  if (word.length === 4) return word.slice(0, 3);
  return word;
}

/** Stems a guest may call the group by: its name words and the words of its label. */
function groupStems(group: CategoryGroup): string[] {
  const labelWords = fold(group.label)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3 && !w.startsWith('горяч'));
  return [
    ...new Set([...(group.name_words ?? []).map(fold), ...labelWords.map(stem)].filter(Boolean)),
  ];
}

/**
 * Groups of the hot-food suggestion for a request typed by the guest (spec 027, US4), or null when
 * the message is not about hot food. Groups the guest refused ("без супов", "кроме вока") go; if
 * the guest named some ("горячий суп", "только вок"), only those stay. An empty list means every
 * group was refused.
 */
export function hotFoodGroups(message: string, groups: CategoryGroup[]): CategoryGroup[] | null {
  const text = fold(message);
  if (!HOT_FOOD.test(text) || NOT_FOOD.test(text)) return null;

  const stems = groups.map(groupStems);
  const named = new Set<number>();
  const refused = new Set<number>();

  const tokens = text.match(/[\p{L}\p{N}]+|[,.!?;]/gu) ?? [];
  let refusing = false;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (REFUSAL_START.test(token)) {
      refusing = true;
      if (token === 'не' && REFUSAL_VERB.test(tokens[i + 1] ?? '')) i++;
      continue;
    }
    if (refusing && REFUSAL_END.test(token)) refusing = false;
    if (LIST_JOINERS.has(token) || token.length < 3 || token.startsWith('горяч')) continue;

    stems.forEach((own, g) => {
      if (!own.some((s) => token.startsWith(s))) return;
      (refusing ? refused : named).add(g);
    });
  }

  return groups.filter((_, g) => (!named.size || named.has(g)) && !refused.has(g));
}
