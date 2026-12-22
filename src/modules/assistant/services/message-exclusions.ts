import { IntentResult } from '../providers/llm.provider.interface';
import { exclusionConcepts, GLUTEN_CONCEPT } from '../../catalog/ingredient-exclusions';

type Slots = IntentResult['slots'];

/**
 * Reads exclusions straight from the guest's words (spec 013, FR-015). The model sometimes loses
 * them ("острый ролл без креветки" came back with empty slots), and a lost exclusion means the
 * filter never runs, so the dictionary concepts are always recovered here.
 */

const ALLERGY = /аллерг|непереносим/;
const GLUTEN_FREE = /безглютен|глютен\s*-?\s*фри|gluten[\s-]*free|целиаки/;
const ALLERGY_DENIED = /(^|[^а-я])(нет|нету|без)\s+(никакой\s+)?(аллерг|непереносим)/;

const REFUSAL =
  /(?:^|[^а-я])(?:без|кроме|нельзя|исключи\p{L}*|убери\p{L}*|никак\p{L}+|не\s+(?:ем|ест|едим|едят|люблю|любит|любим|хочу|хотим|переношу|переносит|надо|нужно))\s+/gu;
const ALLERGEN = /(?:аллерг\p{L}*(?:\s+\p{L}+){0,3}?\s+на|непереносим\p{L}*)\s+/gu;

const SEPARATORS = new Set(['и', 'или', 'ни', 'на', 'также', ',']);
/** Words that start a new thought: what follows is no longer being excluded. */
const STOP_WORDS = new Set(
  'а но с со до от за для чтобы что чем какие какой какую хочу хотим можно люблю посоветуй посоветуйте подбери подберите покажи покажите предложи предложите есть пожалуйста'.split(
    ' ',
  ),
);

function normalise(message: string): string {
  return message.toLowerCase().replace(/ё/g, 'е');
}

export function mentionsAllergy(message: string | undefined): boolean {
  const text = normalise(message ?? '');
  return ALLERGY.test(text) && !ALLERGY_DENIED.test(text);
}

/** Phrases listed right after a trigger: "рыбы, икры или угря до 2000" -> рыбы / икры / угря. */
function listedPhrases(text: string, trigger: RegExp): string[] {
  return [...text.matchAll(trigger)].flatMap((match) => {
    const rest = text.slice(match.index! + match[0].length).split(/[.!?;()\n]/)[0];
    const phrases: string[][] = [[]];

    for (const token of rest.match(/[\p{L}\p{N}-]+|,/gu) ?? []) {
      if (STOP_WORDS.has(token)) break;
      if (SEPARATORS.has(token)) phrases.push([]);
      else phrases[phrases.length - 1].push(token);
    }
    return phrases.map((words) => words.join(' ')).filter(Boolean);
  });
}

export function extractExclusions(message: string): string[] {
  const text = normalise(message);
  const found = listedPhrases(text, REFUSAL).flatMap(exclusionConcepts);
  // No "без" to read the exclusion from: "безглютеновые роллы", "у меня целиакия" (spec 026).
  if (GLUTEN_FREE.test(text)) found.push(GLUTEN_CONCEPT);

  if (mentionsAllergy(message)) {
    // An allergen outside the dictionary is kept as written: the allergy policy must see it.
    const named = listedPhrases(text, ALLERGEN).flatMap((phrase) => {
      const concepts = exclusionConcepts(phrase);
      return concepts.length ? concepts : [phrase];
    });
    found.push(...named);
    // "рыбная аллергия": no list to read, so any known product in the message counts.
    if (!found.length) found.push(...exclusionConcepts(text));
  }

  return [...new Set(found)];
}

/** Adds the recovered exclusions to the model's slots without repeating what it already found. */
export function mergeExclusions(slots: Slots, recovered: string[]): Slots {
  if (!recovered.length) return slots;

  const own = slots.excluded_ingredients ?? [];
  const covered = new Set(own.flatMap((term) => [normalise(term), ...exclusionConcepts(term)]));
  const merged: Slots = {
    ...slots,
    excluded_ingredients: [...own, ...recovered.filter((term) => !covered.has(term))],
  };

  if (slots.preferred_ingredients) {
    merged.preferred_ingredients = slots.preferred_ingredients.filter(
      (term) => !exclusionConcepts(term).some((concept) => recovered.includes(concept)),
    );
  }
  return merged;
}
