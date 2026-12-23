# Quickstart: проверка 027

## Автотесты

```bash
pnpm vitest run src/modules/assistant/tests/shortlist-builder.spec.ts
pnpm vitest run src/modules/rag/tests/hybrid-retriever.spec.ts
pnpm vitest run src/modules/catalog/tests/catalog-name-words.spec.ts
pnpm vitest run -t "category groups"
pnpm test
```

Ожидается: чередование групп, перераспределение мест пустых групп, фильтр `nameWords`, страховка «≥ 2 группы», подсказка без групп даёт прежний шортлист.

## На проде (после выкладки)

1. Обновить payload `hot_food` (пример в [data-model.md](data-model.md)) — SQL-файлом через `docker exec -i ai_assistant_postgres psql`, бэкап строки в `/root`.
2. Спросить API подсказкой 10 раз (кэш ответа сбрасывается новым payload; для повторов — `SUGGESTION_ANSWER_CACHE_TTL_HOURS` не трогать, а смотреть первый ответ и логи шортлиста).
3. В `ai_logs.retrieved_product_ids` последнего запроса: блюда всех 4 групп, ни одна > 12 из 30 (SC-001).
4. Карточки ответа хотя бы из двух групп; в тексте нет температуры доставки и «нет в подборке» (SC-002, SC-003).
5. Прогнать `/root/menu-update/scen.py` — остальные сценарии без регрессий (SC-004).
