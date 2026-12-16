import { IntentResult } from '../providers/llm.provider.interface';

type Slots = IntentResult['slots'];

/**
 * Requests whose handling must not depend on how the model understood them (spec 017): they are
 * read from the guest's words, and the code picks the dishes or the wording.
 */

const COMPLAINT =
  /где\s+(же\s+)?((мой|наш)\s+)?(заказ|курьер)(?!\p{L}|\s+(забрать|получить|оформить|сделать))|жд(у|ем)\s+(уже|заказ|курьер|доставк)|(заказ|курьер)\s+(до сих пор|так и)\s+не|не\s+(привезли|приехал|доставили)|верн(и|ите|уть)\s+(мне\s+)?(деньги|средства)|возврат\s+(денег|средств)|пожаловат|жалоб|(привезли|пришл\p{L}*|приехал\p{L}*|доставили)\s+(\p{L}+\s+){0,2}?(холодн|не\s+то|испорч|чуж|не\s+вс|не\s+полн)|перепутали|испорчен|протух|тухл|отравил|отравлен/u;
const ILLNESS = /отравил|отравлен|тошн|рвот|плохо\s+(стало|себя)/;

const PREGNANCY = /(^|[^а-я])беремен|кормлю\s+грудью|кормящ/;
const PREGNANCY_DENIED = /не\s+беремен/;
const VEGAN = /веган/;
const VEGETARIAN =
  /вегетариан|не\s+(ем|ест|едим|едят)\s+(ни\s+)?(мяс\p{L}*[\s,]+(и|или|ни)\s+рыб|рыб\p{L}*[\s,]+(и|или|ни)\s+мяс)/u;
const KIDS = /реб[её]н|детск|детям|детей|дети|малыш|сыну|дочк|дочери/;

const NOT_SPICY =
  /(^|[^а-я])(без\s+остр|неостр|(не|ничего)\s+(очень\s+|слишком\s+|сильно\s+)?остр|не\s+(ем|ест|едим|едят|люблю|любит|любим)\s+остр)/;
const CHEAPEST = /сам\p{L}+\s+(дешев|недорог|бюджетн)|дешевле\s+всего|минимальн\p{L}*\s+цен/u;
const LOW_CALORIE =
  /низкокалор|малокалор|диетическ|на\s+диете|худею|(мало|меньше|минимум|наименьш\p{L}*)\s+калори/u;

const RESTAURANTS =
  /ресторан|адрес|филиал|где\s+вы|где\s+наход|самовывоз|час\p{L}*\s+работ|режим|график|до\s+скольк|до\s+какого\s+час|(во|со)\s+скольк|открыт|закрыва|работаете|круглосуточ/u;

function normalise(message: string | undefined): string {
  return (message ?? '').toLowerCase().replace(/ё/g, 'е');
}

export function isComplaint(message: string | undefined): boolean {
  return COMPLAINT.test(normalise(message));
}

/** Questions answered by the page that lists the city's restaurants and their hours. */
export function asksAboutRestaurants(message: string | undefined): boolean {
  return RESTAURANTS.test(normalise(message));
}

/** Adds the diet, the sort order and the children's menu the guest asked for. */
export function applyGuestRequest(slots: Slots, message: string): Slots {
  const text = normalise(message);
  const result: Slots = { ...slots };

  if (PREGNANCY.test(text) && !PREGNANCY_DENIED.test(text)) result.diet = 'pregnancy';
  else if (VEGAN.test(text)) result.diet = 'vegan';
  else if (VEGETARIAN.test(text)) result.diet = 'vegetarian';

  if (CHEAPEST.test(text)) result.sort = 'price';
  else if (LOW_CALORIE.test(text)) result.sort = 'calories';

  if (NOT_SPICY.test(text)) {
    result.spicy = false;
    // "острое" is not an ingredient: as an exclusion it would match nothing.
    const isHeat = (term: string) => /^остр/.test(normalise(term));
    result.excluded_ingredients = slots.excluded_ingredients?.filter((term) => !isHeat(term));
  }

  const isOpenRequest = !slots.category && !slots.product_mentions?.length && !slots.allergy_risk;
  if (KIDS.test(text) && isOpenRequest && !result.diet) result.category = 'kids';

  return result;
}

export function complaintReply(message: string | undefined, phone: string) {
  const illness = ILLNESS.test(normalise(message))
    ? ' Если вы плохо себя чувствуете, обратитесь к врачу.'
    : '';
  return {
    reply_text:
      'Мне очень жаль, что так получилось. Я не вижу заказы и не могу помочь с ними сам, ' +
      `поэтому позвоните, пожалуйста, в поддержку: ${phone}. ` +
      `Подготовьте номер заказа, так разберутся быстрее.${illness}`,
    cards: [],
    quick_replies: [],
    actions: [],
    need_clarification: false,
    clarification_question: null,
  };
}
