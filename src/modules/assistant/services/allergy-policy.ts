import { IntentResult } from '../providers/llm.provider.interface';
import { isRecognisedExclusion } from '../../catalog/ingredient-exclusions';
import { mentionsAllergy } from './message-exclusions';
import type { AssistantResponse } from './assistant-orchestrator.service';
import { compositionReason } from './answer-polish';

type Slots = IntentResult['slots'];

const CARD_REASON = 'подходит по указанному составу';

function exclusions(slots: Slots): string[] {
  return (slots.excluded_ingredients ?? []).map((term) => term.trim()).filter(Boolean);
}

/** The guest mentioned an allergy, or the intent parser flagged one behind an exclusion. */
export function isAllergyRequest(message: string | undefined, slots: Slots): boolean {
  if (mentionsAllergy(message)) return true;
  return slots.allergy_risk === true && exclusions(slots).length > 0;
}

/**
 * Answer without any dishes, for an allergy we cannot check: the allergen is not named, or the
 * dictionary does not know how the menu spells it ("орехи" would miss "арахис").
 */
export function allergyRefusal(message: string | undefined, slots: Slots) {
  if (!mentionsAllergy(message)) return null;

  const named = exclusions(slots);
  const unknown = named.filter((term) => !isRecognisedExclusion(term));
  if (named.length && !unknown.length) return null;

  const question = 'На какие продукты у вас аллергия?';
  return {
    reply_text: named.length
      ? `Не могу надёжно проверить блюда по этим продуктам: ${unknown.join(', ')}. ` +
        'Пожалуйста, уточните состав у ресторана перед заказом.'
      : `${question} Подберу блюда по указанному составу, но перед заказом уточните его у ресторана.`,
    cards: [],
    quick_replies: [],
    actions: [],
    need_clarification: !named.length,
    clarification_question: named.length ? null : question,
  };
}

/** Replaces every model-written text of the answer with a wording that promises nothing. */
export function withAllergyNotice(
  response: AssistantResponse,
  slots: Slots,
  compositions?: ReadonlyMap<string, string | null>,
): AssistantResponse {
  const listed = exclusions(slots).join(', ');
  const reply_text = response.cards.length
    ? `Вот блюда, в указанном составе которых мы не нашли: ${listed}. Это не гарантия при аллергии: ` +
      'состав соусов и возможные следы продуктов уточните у ресторана перед заказом.'
    : `Не нашёл подходящих блюд по указанному составу (без: ${listed}). Уточните варианты у ресторана.`;

  return {
    ...response,
    reply_text,
    cards: response.cards.map((card) => ({
      ...card,
      reason: cardReason(card.product_id, compositions),
    })),
    quick_replies: [],
    need_clarification: false,
    clarification_question: null,
  };
}

/** The dish's own composition tells the guest more than one phrase repeated on every card. */
export function cardReason(
  productId: string,
  compositions: ReadonlyMap<string, string | null> | undefined,
  fallback = CARD_REASON,
): string {
  const composition = compositions?.get(productId);
  return composition ? compositionReason(composition) : fallback;
}
