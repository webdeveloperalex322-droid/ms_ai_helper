# Contract: ответ на вопрос о пищевой ценности

Внешний API не меняется: `POST /v1/assistant/product-answer`, тот же DTO ответа. Меняется содержимое `reply_text`, `actions` и `ai_logs.llm_response` для вопросов о калорийности, КБЖУ, массе и составе.

## Распознавание

`isNutritionQuestion(message, intent)` возвращает true, если `intent === 'nutrition_question'` **или** текст гостя совпадает с `/калори|ккал|кбжу|\bбжу|белк|жир|углевод|состав|из чего|что входит|ингредиент|глутамат|сколько грамм|вес порции/i`. Вопрос «есть ли у вас X» без этих слов — обычный товарный.

Вопросы-аллергии сначала проходят `allergyRefusal` / `isAllergyRequest`, как сейчас: их порядок и тексты не меняются (FR-011).

## Сервис

```ts
// src/modules/nutrition/services/nutrition-reference.service.ts
interface NutritionReferenceService {
  /** Active document of the network, or null when nothing is loaded. */
  document(rn: string): Promise<{ id: string; date: string; sourceUrl: string } | null>;
  /** One match per candidate, in input order. Never throws: on error every match is source 'catalog' / 'none'. */
  lookup(input: { rn: string; cityName?: string; question: string;
                  candidates: Array<{ product_id: string; name: string; calories?: number;
                                      protein?: number; fat?: number; carbs?: number; weight?: number }> })
    : Promise<NutritionMatch[]>;
}
```

`question` нужен, чтобы выбрать вариант размера («пицца 30 см»).

## Кандидат в rerank

`ProductCandidate` получает необязательное поле:

```ts
nutrition?: {
  source: 'reference' | 'catalog';
  variants: Array<{ label?: string /* "30 см", "в сет" */; kcal: number; protein?: number; fat?: number;
                    carbs?: number; net_weight_g?: number; composition?: string /* только reference, ≤ 600 симв. */ }>;
}
```

Поле заполняется только при `isNutritionQuestion` и только для первых 5 кандидатов (блюда из `product_mentions` идут первыми). В остальных случаях `calories` по-прежнему передаётся, только если гость о ней спросил (текущее правило `withCalories`). Если `nutrition` задан, `calories` кандидата в промпт не идёт: два источника не смешиваются (FR-006).

Правила промпта (добавка к `buildRerankMessages`):
- Цифры и состав называй только из `nutrition`. Если `source=catalog`, состав не называй полным.
- Калорийность и БЖУ указаны на 100 г. На порцию пересчитывай только по `net_weight_g` и пиши «примерно, в расчёте на порцию N г».
- Если у блюда несколько вариантов (размеры), назови нужный или перечисли варианты.
- Не пиши дату и источник: их добавит код.

## Ответ

| Ситуация | `reply_text` (суффикс добавляет код) | `actions` |
|---|---|---|
| хотя бы одно названное блюдо из справочника | «…» + «\n\nКБЖУ и состав — по справочнику сети на 17.01.2024.» | `open_url` → `source_url`, title «Калорийность и состав» |
| блюдо есть только в каталоге (Q1 B) | «…» + «\n\nКалорийность указана по карточке товара.» | — |
| смешанный ответ (несколько блюд) | оба суффикса | `open_url` на документ |
| данных нет нигде | ответ модели + «Данных о калорийности этого блюда у нас нет. Состав и пищевую ценность можно уточнить по телефону {SUPPORT_PHONE}.» | `open_url` на документ, если справочник загружен |
| LLM таймаут или ошибка | шаблон `nutritionTemplate(match)`: «{Название}: {kcal} ккал на 100 г, белки {p} г, жиры {f} г, углеводы {c} г, порция {w} г.» + суффикс | как выше; карточки — `forLLMTimeout(shortlist)` |
| проверка цифр не прошла | тот же шаблон, `validation_status = 'nutrition_guard'` | как выше |

Цифры в шаблоне — с десятичной запятой («5,7 г»), без лишних нулей.

**Проверка цифр (FR-007)**: каждое число рядом с `ккал|кдж|г белк|г жир|г углевод|белк[а-я]* \d|жир[а-я]* \d|углевод[а-я]* \d` в `reply_text` должно входить в допустимый набор: значения `nutrition.variants` выбранных кандидатов и `round(v * w / 100)` с точностью 1 и 0,1. Иначе сработает шаблон.

## Журнал

`ai_logs.llm_response.nutrition`:

```json
{ "document_id": "…", "document_date": "2024-01-17",
  "items": [ { "product_id": "…", "source": "reference", "item_ids": ["…"] },
             { "product_id": "…", "source": "catalog", "item_ids": [] } ],
  "guard": false }
```
