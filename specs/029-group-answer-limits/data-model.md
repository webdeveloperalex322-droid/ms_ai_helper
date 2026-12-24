# Data Model: 029

## admin_rules (изменение)

| Колонка | Тип | Default | Null | Смысл |
|---|---|---|---|---|
| `min_answer_groups` | integer | 4 | да | Мин. разделов в ответе подсказки с группами |
| `max_answer_groups` | integer | 5 | да | Макс. разделов в ответе подсказки с группами |
| `max_cards_per_group` | integer | 6 | да | Макс. блюд в одном разделе ответа |

Правила проверки (админка, R5): целое ≥ 1; `min_answer_groups ≤ max_answer_groups`; `max_cards_per_group ≤ 20`. Пусто → значение по умолчанию при чтении.

Миграция генерируется `pnpm db:generate` из схемы Drizzle (не руками). Существующие строки получают default.

## GroupLimits (в коде, не в БД)

```text
{ minGroups: number; maxGroups: number; perGroup: number }
```

Источник: строка `admin_rules` сети и платформы → поля выше; отсутствующие → 4 / 5 / 6.

Производные:
- лимит карточек ответа с группами = `maxGroups × perGroup` (30);
- выбор модели = `maxGroups × 2` (10);
- шортлист с группами = `min(групп подсказки × perGroup, 60)`.

## Ответ product-answer

Формат не меняется. У подсказки с группами `cards` может быть до `maxGroups × perGroup` элементов; `groups` (spec 028) по-прежнему ссылается на них.
