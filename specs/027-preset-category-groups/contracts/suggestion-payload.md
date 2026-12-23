# Contract: payload подсказки

Внешний API ответа (`POST /v1/assistant/product-answer`) не меняется: тот же запрос с `suggestion_id`, тот же ответ.

Меняется формат payload подсказки, который администратор задаёт:
- в AdminJS (поле «Payload (JSON)», без валидации схемы);
- через admin-config API (`SuggestionPayloadDto`): добавляется необязательное поле `category_groups: CategoryGroupDto[]`
  (`label: string`, `category?: string`, `name_words?: string[]`), иначе глобальный `ValidationPipe` с whitelist выбросит поле.

Ответ `GET` списка подсказок (`payload_preview`) не меняется.
