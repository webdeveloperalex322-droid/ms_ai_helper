import {
  CandidateNutrition,
  IntentParseInput,
  KnowledgeAnswerInput,
  KnowledgePassageInput,
  ProductCandidate,
  RerankerInput,
} from '../../modules/assistant/providers/llm.provider.interface';

const INTENT_VALUES = [
  'product_recommendation',
  'product_question',
  'product_compare',
  'product_filter',
  'nutrition_question',
  'allergen_question',
  'info_question',
  'complaint',
  'unsupported',
] as const;

/** Answer time is mostly the number of tokens the model writes, so the output is kept minimal. */
const COMPACT_JSON =
  'Верни ТОЛЬКО валидный JSON одной строкой: без markdown, отступов и переносов между полями.';

/** Shared by both answer prompts: the 2026-12-16 run greeted, said "Да" to open questions, mixed genders. */
const TONE = `- Не здоровайся. Не начинай ответ с «Да» или «Нет», если гость не задал вопрос, на который так
  отвечают («есть ли…», «можно ли…»).
- О себе говори в мужском роде: «подобрал», «нашёл».
- Цену, если она нужна в тексте, пиши со знаком ₽: «389 ₽».`;

/**
 * How a guest-facing answer should read (spec 022). A short extract of the
 * humanizer-ru skill: only the markers that fit an answer of a few sentences.
 */
export const ANSWER_STYLE = `Стиль текста для гостя:
- Начинай с сути. Без подводок и вежливых вставок: «Конечно», «Отличный вопрос», «Важно отметить»,
  «Стоит отметить», «Обратите внимание».
- Без «не просто X, а Y», «не только…, но и…», пафоса («идеально», «настоящее наслаждение»,
  «гармония вкуса») и итоговых формул («Таким образом», «В итоге», «Приятного аппетита!»).
- Простые слова: «этот», а не «данный»; глагол вместо «является», «представляет собой»,
  «осуществляется».
- Пояснение и пример ставь через запятую или двоеточие. Тире оставляй там, где его требует
  грамматика: «Филадельфия — ролл с лососем».
- Не повторяй один и тот же зачин в соседних фразах.
- Не добавляй оценок и фактов, которых нет в данных.`;

export function buildIntentParseMessages(input: IntentParseInput) {
  const system = `Ты парсер намерений для AI-помощника доставки суши и роллов.
${COMPACT_JSON}

Допустимые intent: ${INTENT_VALUES.join(', ')}.

Поля slots (все опциональны):
- category, budget_max, preferred_ingredients, excluded_ingredients,
  taste, spicy (true/false/null), people_count, product_mentions, scenario,
  excluded_product_names, allergy_risk (boolean).

Правила:
1. Сначала определи, о чём вопрос: о блюдах меню или о сервисе.
   - info_question — вопрос о сервисе, а не о конкретных блюдах: доставка (стоимость, зоны, время,
     минимальный заказ), оплата (как и чем оплатить), бонусы и кешбэк, акции и промокоды, адреса и
     часы работы ресторанов, самовывоз, компания, юридические условия, контакты поддержки.
     Примеры: «как можно оплатить заказ», «сколько стоит доставка», «какие акции сейчас»,
     «где ваши рестораны», «до скольки работаете», «что вы делаете с моими персональными данными»
     → info_question, slots пустые.
   - complaint — статус конкретного заказа, опоздание, жалоба на еду, курьера или обслуживание,
     возврат денег.
   - unsupported — история заказов, личный кабинет, темы вне доставки еды.
   - Вопрос «есть ли у вас …» о любой еде или напитке — товарный intent, а не unsupported.
   - Если в вопросе названо блюдо или категория меню — это товарный intent, даже если рядом есть слова
     про доставку или цену.
2. Списки «Категории» и «Ингредиенты» в контексте — это справочник того, что бывает в меню,
   а НЕ предпочтения пользователя. Заполняй preferred_ingredients, excluded_ingredients, category
   только тем, что пользователь сам назвал в сообщении. Если он ничего не назвал — оставь slots пустыми.
   category — только код из справочника (то, что до скобок), подходящий по названию в скобках:
   «суп» → код категории с супами, «сет» → код категории с сетами.
3. budget_max — число в рублях, если пользователь указал бюджет («до 1500»).
4. excluded_ingredients — ингредиенты после «без».
5. В slots пиши только заполненные поля, пустые и null не пиши.`;

  const contextParts: string[] = [];
  if (input.screenContext) contextParts.push(`Экран: ${input.screenContext}`);
  if (input.target) contextParts.push(`Канал: ${input.target}`);
  if (input.knownCategories?.length) {
    contextParts.push(`Категории: ${input.knownCategories.join(', ')}`);
  }
  if (input.knownIngredients?.length) {
    contextParts.push(`Ингредиенты: ${input.knownIngredients.join(', ')}`);
  }

  const userContent = [
    `Сообщение пользователя: ${input.message}`,
    contextParts.length ? `Контекст:\n${contextParts.join('\n')}` : null,
    'Формат ответа: {"intent":"...","slots":{}}',
  ]
    .filter(Boolean)
    .join('\n\n');

  return [
    { role: 'system' as const, content: system },
    { role: 'user' as const, content: userContent },
  ];
}

/** Rules for a question about calories, macros, weight or composition (spec 024). */
const NUTRITION_RULES = `
У некоторых блюд есть nutrition — пищевая ценность. Если гость спросил о калорийности, БЖУ, массе
или составе:
- Цифры и состав называй только из nutrition. Не бери их из ingredients и не придумывай.
- kcal, p (белки), f (жиры), c (углеводы) — на 100 г. На порцию пересчитывай только по weight и
  пиши «примерно, в расчёте на порцию N г».
- Если у блюда несколько вариантов (размер, «в сет»), назови тот, о котором спросили, или
  перечисли варианты.
- source=catalog значит, что состав неизвестен: не называй состав полным и не перечисляй его.
- О составе: перечисли основные ингредиенты из composition. На вопрос об ингредиенте ответь «да»
  или «нет» и скажи, в какой части блюда он есть. Не добавляй ингредиентов, которых нет в
  composition. Если composition_complete=false, отсутствие ингредиента не доказано: так и скажи.
- Если у названного блюда nutrition нет, скажи, что данных о его пищевой ценности нет.
- Не пиши дату и источник данных: их добавят отдельно.
`;

/**
 * A question about portion weight or satiety: "сравни по весу", "сколько весит",
 * "что сытнее", "какая порция больше". "весь", "весёлый", "весна" do not count.
 */
const WEIGHT_QUESTION_RE = /(?:^|[^а-яё])(?:вес(?![ьеён])|грамм)|сытн|наесть|наедаться|порци/i;

const WEIGHT_RULE = `- weight — вес порции в граммах по меню. Сравнивай по нему вес и сытность. Если у блюда weight
  нет, скажи, что его вес в меню не указан.
`;

const GROUPS_RULE = `- group — раздел меню, из которого взято блюдо. Выбирай блюда из разных групп.
`;

/** With limits (spec 029) the rule names them; the code still brings the pick to them. */
const groupsRule = (limits?: RerankerInput['group_limits']) =>
  limits
    ? `- group — раздел меню, из которого взято блюдо. Выбирай блюда из разных групп:
  от ${limits.minGroups} до ${limits.maxGroups} групп, не больше ${limits.perGroup} блюд из одной группы. Сначала лучшие.
`
    : GROUPS_RULE;

export function buildRerankMessages(input: RerankerInput) {
  const maxCards = input.max_cards ?? 5;
  // Given calories, the model quotes them in every answer, so they are sent only when asked for.
  const withCalories =
    input.constraints.sort === 'calories' ||
    input.constraints.calories_max ||
    /калор|ккал|кбжу/i.test(input.user_request);
  const withNutrition = input.candidates.some((c) => c.nutrition);
  // A suggestion over several groups of dishes, e.g. soups, wok and baked rolls (spec 027).
  const withGroups = input.candidates.some((c) => c.group);
  // Same as calories: the catalogue weight goes only to a question about weight or satiety.
  const withWeight =
    WEIGHT_QUESTION_RE.test(input.user_request) && input.candidates.some((c) => c.weight);
  const candidateLines = input.candidates.map((c, index) =>
    formatCandidate(
      {
        ...c,
        // Two sources of figures never meet: with `nutrition` the catalogue calories stay out (FR-006).
        calories: c.nutrition || !withCalories ? undefined : c.calories,
        // ...and so does the catalogue weight: the reference carries its own net weight.
        weight: c.nutrition || !withWeight ? undefined : c.weight,
      },
      index + 1,
    ),
  );

  const system = `Ты помощник по подбору товаров из меню доставки суши.
Выбирай ТОЛЬКО из переданного списка кандидатов и указывай номер кандидата (n).
Не придумывай товары, цены и состав.
Не давай медицинских гарантий по аллергиям. Никогда не называй блюда безопасными.

Как писать reply_text:
- Сначала прямо ответь на вопрос гостя, потом предложи блюда. Если спросили о калорийности,
  составе или разнице между блюдами — назови их.
- calories — калорийность в ккал на 100 г. Если гость спросил о ней, а её нет, скажи, что она не
  указана в меню.
${withWeight ? WEIGHT_RULE : ''}- Если гость сам назвал, что хочет, а подходит не всё (например, запечённый ролл с угрём только
  один), скажи об этом и не выдавай остальные за подходящие. Не пиши, что каких-то блюд нет, если
  гость о них не спрашивал.
- Говори о блюде только то, что видно из его названия и состава. Не пиши, с какой температурой
  оно приедет и как его готовят, если этого нет в названии и составе.
${withGroups ? groupsRule(input.group_limits) : ''}
- sort в ограничениях значит, что блюда уже упорядочены: price — от самых дешёвых, calories —
  от самых лёгких. Назови первое и выбери несколько первых по порядку.
- Пиши коротко: одно-два предложения. Выбранные блюда гость увидит карточками с названием, ценой и
  составом, поэтому не пиши цены, состав и список блюд, если гость о них не спрашивал. Скажи,
  что объединяет выбранные блюда или чем они различаются: «есть запечённые, в темпуре и с
  лава-соусом». Блюдо называй, только если оно и есть ответ: «ближе всего к Филадельфии — Лава
  с лососем».
- Число людей и бюджет называй, только если гость сам написал их в запросе.
- Не называй блюда популярными, хитами или новинками, если этого нет в данных.
- Не считай общую сумму заказа.
- Гость не знает, как ты устроен: не упоминай кандидатов, список, подборку, переданные данные и
  ограничения.
  Вместо этого говори «в меню».
${TONE}
${withNutrition ? NUTRITION_RULES : ''}
reason — до 6 слов: чем это блюдо отличается от других выбранных (главный ингредиент, соус,
способ приготовления, размер). У каждого блюда свой reason. Не повторяй название, цену и слова
запроса гостя: если просили «без рыбы», не пиши «без рыбы» на каждой карточке.
quick_replies — до 3 коротких запросов, которые гость может отправить следующим сообщением:
другая начинка, категория или бюджет. Не предлагай «ещё», «показать больше», уже показанное и
«дешевле», если блюда уже от самых дешёвых.
need_clarification и clarification_question добавляй, только если без уточнения не ответить.

${ANSWER_STYLE}

${COMPACT_JSON}`;

  const userContent = [
    `Запрос пользователя: ${input.user_request}`,
    `Ограничения: ${JSON.stringify(input.constraints)}`,
    `Кандидаты (${input.candidates.length}):\n${candidateLines.join('\n')}`,
    `Выбери до ${maxCards} лучших товаров.`,
    'Формат ответа: {"reply_text":"короткий ответ пользователю",' +
      '"selected":[{"n":1,"reason":"краткая причина на русском"}],' +
      '"quick_replies":["вариант 1","вариант 2"]}',
  ].join('\n\n');

  return [
    { role: 'system' as const, content: system },
    { role: 'user' as const, content: userContent },
  ];
}

/**
 * Service question answered from site page fragments. The model is pinned to
 * the passages: no invented prices, hours or addresses, and an explicit
 * `not_found` when the passages do not cover the question.
 */
export function buildKnowledgeAnswerMessages(input: KnowledgeAnswerInput) {
  const system = `Ты помощник службы доставки суши «Суши Мастер». Отвечаешь на вопросы о сервисе:
доставка, оплата, бонусы, акции, рестораны, компания, условия.

Правила:
- Отвечай ТОЛЬКО по приведённым фрагментам страниц сайта. Не выдумывай цены, сроки, адреса,
  проценты и условия, которых нет во фрагментах.
- Если во фрагментах нет ответа на вопрос — поставь not_found: true и коротко скажи, что на сайте
  такой информации нет, и предложи уточнить у поддержки ресторана.
- Не давай медицинских гарантий (по аллергиям и т. п.).
- Если спрашивают адреса ресторанов, перечисли адреса и часы работы из фрагмента о ресторанах
  города. Если спрашивают только, до скольки работаете, и адрес не назван, не перечисляй все
  адреса: скажи, во сколько закрывается большинство ресторанов, назови самый ранний и самый
  поздний час закрытия и предложи назвать адрес или район. Если адрес назван, ответь про него.
- Стоимости доставки и минимальной суммы заказа на сайте нет: они зависят от адреса и видны
  после его ввода на странице доставки или в корзине. На такой вопрос скажи это, посоветуй ввести
  адрес на сайте или в приложении и поставь not_found: false. Не придумывай суммы и не проси
  гостя написать адрес тебе: ты его не проверишь.
- Говоря об акции, назови её промокод и срок, если они есть во фрагментах.
- Гость не видит фрагменты: не упоминай фрагменты, материалы и предоставленную информацию,
  говори «на сайте».
- Отвечай кратко (до 600 символов, список ресторанов — до 1100), по-русски, дружелюбно, без
  markdown внутри текста.
- В used_passages перечисли номера фрагментов, на которые опирался ответ.
- quick_replies — до 3 коротких следующих вопросов по теме, не повторяй вопрос гостя.
${TONE}
- ${COMPACT_JSON}

${ANSWER_STYLE}`;

  const passages = input.passages.map((p, index) => formatPassage(p, index + 1)).join('\n\n');

  const userContent = [
    `Вопрос пользователя: ${input.question}`,
    input.city_name ? `Город: ${input.city_name}` : null,
    `Фрагменты страниц сайта (${input.passages.length}):\n${passages}`,
    'Формат ответа: {"answer_text":"ответ пользователю","used_passages":[1],' +
      '"not_found":false,"quick_replies":["вопрос 1","вопрос 2"]}',
  ]
    .filter(Boolean)
    .join('\n\n');

  return [
    { role: 'system' as const, content: system },
    { role: 'user' as const, content: userContent },
  ];
}

function formatPassage(passage: KnowledgePassageInput, n: number): string {
  const header = passage.heading ? `${passage.title} › ${passage.heading}` : passage.title;
  return `[${n}] ${header}\n${passage.text}`;
}

function formatCandidate(candidate: ProductCandidate, n: number): string {
  const parts = [
    `n=${n}`,
    `name=${candidate.name}`,
    // "RUB" here ended up in replies as "69 RUB".
    `price=${candidate.price} ${candidate.currency === 'RUB' ? '₽' : candidate.currency}`,
  ];
  if (candidate.ingredients?.length) parts.push(`ingredients=${candidate.ingredients.join(', ')}`);
  if (candidate.allergens?.length) parts.push(`allergens=${candidate.allergens.join(', ')}`);
  if (candidate.tags?.length) parts.push(`tags=${candidate.tags.join(', ')}`);
  if (candidate.group) parts.push(`group=${candidate.group}`);
  if (candidate.calories) parts.push(`calories=${candidate.calories}`);
  if (candidate.weight) parts.push(`weight=${candidate.weight} г`);
  if (candidate.nutrition) parts.push(formatNutrition(candidate.nutrition));
  return `- ${parts.join('; ')}`;
}

function formatNutrition(nutrition: CandidateNutrition): string {
  const variants = nutrition.variants.map((v) => {
    const figures = [
      v.label ? `вариант ${v.label}` : null,
      `kcal=${v.kcal}`,
      v.protein !== undefined ? `p=${v.protein}` : null,
      v.fat !== undefined ? `f=${v.fat}` : null,
      v.carbs !== undefined ? `c=${v.carbs}` : null,
      v.net_weight_g ? `weight=${v.net_weight_g} г` : null,
      v.composition ? `composition=${v.composition}` : null,
      v.composition && v.composition_complete === false ? 'composition_complete=false' : null,
    ];
    return figures.filter(Boolean).join(', ');
  });
  return `nutrition(source=${nutrition.source}): ${variants.join(' | ')}`;
}
