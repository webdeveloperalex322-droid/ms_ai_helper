import type { AssistantResponse } from './assistant-orchestrator.service';
import { IntentResult } from '../providers/llm.provider.interface';
import { cardReason } from './allergy-policy';

type Slots = IntentResult['slots'];

const DOCTOR = 'При беременности и кормлении рацион лучше согласовать с врачом.';

/** The wording for a diet is ours: the model must not promise that a dish suits a pregnancy. */
export function withDietNotice(
  response: AssistantResponse,
  slots: Slots,
  {
    isAllergy,
    compositions,
  }: { isAllergy: boolean; compositions?: ReadonlyMap<string, string | null> },
): AssistantResponse {
  if (!slots.diet) return response;

  // The allergy text already lists the exclusions and must stay as it is.
  if (isAllergy) {
    return slots.diet === 'pregnancy'
      ? { ...response, reply_text: `${response.reply_text} ${DOCTOR}` }
      : response;
  }

  const hasCards = response.cards.length > 0;
  if (slots.diet === 'pregnancy') {
    return {
      ...response,
      reply_text: hasCards
        ? `${DOCTOR} Вот блюда, в указанном составе которых нет рыбы, морепродуктов и икры. ` +
          'Уточните у ресторана, что все продукты прошли полную тепловую обработку.'
        : `${DOCTOR} По указанному составу ничего подходящего не нашёл, уточните варианты у ресторана.`,
      cards: response.cards.map((card) => ({
        ...card,
        reason: cardReason(
          card.product_id,
          compositions,
          'в составе не указаны рыба, морепродукты и икра',
        ),
      })),
      quick_replies: [],
      need_clarification: false,
      clarification_question: null,
    };
  }

  const name = slots.diet === 'vegan' ? 'веганских' : 'вегетарианских';
  return hasCards
    ? {
        ...response,
        reply_text: `${response.reply_text} Подобрал по составу из меню, состав соусов и бульонов уточните у ресторана.`,
      }
    : {
        ...response,
        reply_text: `Не нашёл ${name} блюд по указанному составу. Уточните варианты у ресторана.`,
        quick_replies: [],
        need_clarification: false,
        clarification_question: null,
      };
}
