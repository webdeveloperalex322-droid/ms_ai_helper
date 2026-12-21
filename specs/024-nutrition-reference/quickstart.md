# Quickstart: проверка справочника калорийности и состава

**Контракты**: [cli-nutrition.md](./contracts/cli-nutrition.md), [nutrition-answer.md](./contracts/nutrition-answer.md) | **Модель данных**: [data-model.md](./data-model.md)

## Предусловия

- Локальная БД (Postgres + pgvector), `pnpm db:migrate` применил миграцию 024.
- Каталог сети импортирован (есть товары Тюмени).
- PDF лежит в `data/nutrition/consumer-info-2024-01-17.pdf`.

## 1. Извлечение (US3)

```bash
pnpm nutrition:extract data/nutrition/consumer-info-2024-01-17.pdf --out data/nutrition/2024-01-17.json
```

Ожидание: код 0, `items` ≥ 213 (95% от 224), разделы от «Сеты» до «Пицца 35 см» без хвоста «…получения». В снимке:
- `Суп Том Ям`: kcal 74, protein 4, fat 5, carbs 4;
- `Суп Рамен`: kcal 44, состав содержит «глутамат натрия»;
- `ПОКЕ с лососем СМ`: `net_weight_raw` = `285/10/30`;
- `Суши-пицца с лососем`: состав начинается с «Рис заправл.», без хвоста предыдущей позиции.

## 2. Пробный импорт и отчёт сопоставления (US3, SC-004)

```bash
pnpm nutrition:import data/nutrition/2024-01-17.json --br <tyumen br> --dry-run
```

Ожидание: БД не изменилась, отчёт содержит `exact / fuzzy / alias / variants / unmatched`. Нужно вручную просмотреть все строки `fuzzy` и 30 случайных `exact`. Неверные пары записать в `data/nutrition/aliases.json` как `null`.

## 3. Импорт, повтор, замена (FR-004)

```bash
pnpm nutrition:import data/nutrition/2024-01-17.json        # inserted 224
pnpm nutrition:import data/nutrition/2024-01-17.json        # skipped (hash совпал)
pnpm nutrition:import data/nutrition/2024-01-17.json --force # replace, в БД снова один активный документ
```

## 4. Ответы ассистента (US1, US2)

`pnpm start:dev` с `LLM_PROVIDER=openai` (с mock проверяются только суффиксы, шаблоны и журнал).

| Вопрос | Ожидание |
|---|---|
| «сколько калорий в супе Том Ям» | 74 ккал на 100 г, порция; суффикс «по справочнику сети на 17.01.2024»; `open_url` на документ; карточка супа |
| «сколько калорий во всей порции Том Яма» | пересчёт с пометкой «примерно, в расчёте на порцию» |
| «есть ли глутамат в супе Рамен» | «да», в бульоне/пасте; оговорка про дату документа |
| «КБЖУ пиццы Арабская» | варианты 23/30/35 см или уточнение размера |
| «сколько калорий в онигири с лососем» (нет в справочнике) | цифры карточки + «Калорийность указана по карточке товара» |
| «подбери что-нибудь до 300 ккал» | поведение как до фичи (FR-013): сортировка/фильтр по каталогу |

Контрольный набор SC-002/SC-003: 20 вопросов в `data/dialogs/nutrition-questions.txt`, прогон

```bash
pnpm dialogs:run --key <key> --questions data/dialogs/nutrition-questions.txt --out data/dialogs/2026-12-XX-024.md
```

Сверить каждую цифру с документом. Допустимо 0 расхождений.

## 5. Журнал

```sql
select user_message, llm_response->'nutrition' from ai_logs order by created_at desc limit 5;
```

Ожидание: `document_date = 2024-01-17`, у каждого показанного блюда указан `source`.

## 6. Прод

С 025 справочник загружает администратор: «Настройки → Справочник КБЖУ → Импортировать». Ниже — ручной путь, если админка недоступна.

В образе нет `dist/scripts` и `tsx`, поэтому импорт идёт через runner [scripts/nutrition-import.prod.cjs](../../scripts/nutrition-import.prod.cjs), который подключает собранные `dist/src` сервисы. Миграция `0011` применяется при выкладке. Порядок:

```bash
scp data/nutrition/2024-01-17.json data/nutrition/aliases.json scripts/nutrition-import.prod.cjs mshelper-prod:/opt/ai-assistant/data/nutrition/
ssh mshelper-prod
cd /opt/ai-assistant/data/nutrition
docker cp nutrition-import.prod.cjs ai_assistant_app:/app/nutrition-import.cjs
docker cp 2024-01-17.json ai_assistant_app:/app/nutrition-2024-01-17.json
docker cp aliases.json ai_assistant_app:/app/nutrition-aliases.json
docker exec -w /app ai_assistant_app node nutrition-import.cjs nutrition-2024-01-17.json --aliases nutrition-aliases.json --dry-run </dev/null
docker exec -w /app ai_assistant_app node nutrition-import.cjs nutrition-2024-01-17.json --aliases nutrition-aliases.json </dev/null
```

Ожидание: `inserted: 248 items`, в `import_jobs` строка `nutrition_import`, на главной админки «Справочник КБЖУ». Сервис подхватит документ не позже чем через 60 с, перезапуск не нужен. Локально runner проверяется так: `node -r dotenv/config scripts/nutrition-import.prod.cjs data/nutrition/2024-01-17.json --dry-run`.

**Выкладка 2026-12-21**: деплой через push в `main`, миграция `0011` применена. Импорт на проде: документ `4bff7cd7-5d8e-462f-8bc5-b56f34321e82`, 248 позиций; каталог сети 282 товара, совпало 70 точно и 4 нечётко, 208 без пары. Пара «Сет Мой любимый Одинцово нью» → «Мой любимый Одинцово» запрещена в `aliases.json` (вероятно, другая версия сета). Проверка: «сколько калорий в супе Том Ям» → 74 ккал, суффикс с датой и ссылка на PDF; «роллы до 300 ккал» → подбор по каталогу без справочника.

## 7. Тесты

```bash
pnpm vitest run src/modules/nutrition
pnpm vitest run src/modules/assistant -t nutrition
```
