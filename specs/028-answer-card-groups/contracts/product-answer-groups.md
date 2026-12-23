# Contract: `groups` в ответе `POST /v1/assistant/product-answer`

Поле добавлено, остальные поля ответа не менялись.

```jsonc
{
  "request_id": "…",
  "reply_text": "…",
  "cards": [
    { "product_id": "p-soup", "name": "Том ям", "price": 450, "currency": "RUB", "reason": "…", "ui_action": "show_product_card" },
    { "product_id": "p-roll", "name": "Запечённая Филадельфия", "price": 520, "currency": "RUB", "reason": "…", "ui_action": "show_product_card" },
    { "product_id": "p-wok",  "name": "Удон с курицей", "price": 390, "currency": "RUB", "reason": "…", "ui_action": "show_product_card" }
  ],
  "groups": [
    { "category_id": "CAT-ROLL", "name": "Роллы и суши", "product_ids": ["p-roll"] },
    { "category_id": "CAT-WOK",  "name": "ВОК",          "product_ids": ["p-wok"] },
    { "category_id": "CAT-SOUP", "name": "Супы и салаты", "product_ids": ["p-soup"] }
  ],
  "quick_replies": [],
  "actions": [{ "type": "show_products", "product_ids": ["p-soup", "p-roll", "p-wok"] }],
  "need_clarification": false,
  "clarification_question": null
}
```

Правила:

- `groups` есть всегда. Без карточек это `[]`.
- Каждый `product_id` из `cards` входит ровно в одну группу. Данные карточки клиент берёт из `cards` по `product_id`.
- Группы идут в порядке меню сети. Внутри группы id идут в порядке `cards`.
- `category_id: null` и `name: "Другое"` получают блюда без раздела; такая группа всегда последняя.
- Клиент, который не знает `groups`, показывает `cards` как раньше.
