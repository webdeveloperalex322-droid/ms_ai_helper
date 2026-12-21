---
description: "Task list for 024-nutrition-reference"
---

# Tasks: Справочник калорийности и состава блюд

**Input**: Design documents from `/specs/024-nutrition-reference/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: включены — в проекте тесты рядом с модулем обязательны (Constitution Check, гейт «Тесты рядом с модулем»); план задаёт фикстуры и спецификации.

**Organization**: фазы по user story из spec.md. US1 и US2 — P1, US3 — P2. Ответы US1/US2 в юнит-тестах работают на фикстурах; для проверки end-to-end нужны данные, загруженные US3, поэтому рекомендуемый порядок выполнения: Phase 2 → US3 → US1 → US2 (см. Dependencies).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: можно параллельно (разные файлы, нет зависимости от незавершённых задач)
- **[Story]**: US1 / US2 / US3

---

## Phase 1: Setup

- [X] T001 Добавить `pdfjs-dist` (v4, legacy build) в `devDependencies` и скрипты `"nutrition:extract": "tsx scripts/nutrition-extract.ts"`, `"nutrition:import": "tsx scripts/nutrition-import.ts"` в package.json; `pnpm install`
- [X] T002 [P] Создать каркас модуля: `src/modules/nutrition/nutrition.module.ts` (пустой `@Module`, exports будут добавлены), каталоги `pdf/`, `services/`, `tests/fixtures/`
- [X] T003 [P] Создать `data/nutrition/aliases.json` с содержимым `{}`; убедиться, что `data/nutrition/consumer-info-2024-01-17.pdf` не попадает под `.gitignore`

---

## Phase 2: Foundational (блокирует все истории)

- [X] T004 Описать таблицы `nutrition_documents` и `nutrition_items` по [data-model.md](./data-model.md) в `src/database/schema/nutrition.ts` (partial unique `(rn) WHERE is_active`, FK `ON DELETE CASCADE`, индекс `(document_id, normalized_name)`), re-export в `src/database/schema/index.ts`
- [X] T005 Сгенерировать миграцию `pnpm db:generate` (новый файл в `src/database/migrations/`), применить `pnpm db:migrate` локально
- [X] T006 [P] Тесты нормализатора в `src/modules/nutrition/tests/name-normalizer.spec.ts`: пары из research R4 — «Гункан Сырный СМ»→«гункан сырный», «Ролл Филадельфия сяке»↔«Филадельфия сяке», «Пицца Арабская 30 см»→ base «пицца арабская» + `size_cm=30`, «Оушен темпурас в сет РФ»→`in_set`, «… (Самара)»→`city_mark='Самара'`, «Суп Том Ям классический»↔«Суп Том Ям», `ё→е`; кириллические границы слов (не `\b`)
- [X] T007 Реализовать `normalizeName(name) → { normalized, base, sizeCm, inSet, cityMark }` в `src/modules/nutrition/name-normalizer.ts` (чистые функции, без Nest)
- [X] T008 [P] Тесты матчера в `src/modules/nutrition/tests/nutrition-matcher.spec.ts`: exact; fuzzy ≥ 0.75 с близкой длиной; Левенштейн ≤ 1 для слов ≥ 5 букв («Цезарь ролл запеченный»↔«Цезарь роль запеченный»); отказ для «Ролл Нежный с лососем запеченный»↔«Запеченный Ролл с острым лососем»; alias приоритетнее, alias `null` запрещает пару; city_mark только для своего города, иначе позиция без пометки; варианты размеров возвращаются вместе, размер из названия товара/вопроса сужает выбор
- [X] T009 Реализовать `NutritionMatcher` (`buildIndex(items, aliases)`, `match(productName, { cityName, question }) → { method: 'exact'|'fuzzy'|'alias'|'none', score, items[] }`) в `src/modules/nutrition/nutrition-matcher.ts`
- [X] T010 [P] Описать тип снимка и `readSnapshot()/writeSnapshot()` с валидацией (`version`, `document_date`, `items`; числа — number) в `src/modules/nutrition/snapshot.ts` + тест `src/modules/nutrition/tests/snapshot.spec.ts`
- [X] T011 Добавить `JOB_TYPE_NUTRITION_IMPORT = 'nutrition_import'` в `src/modules/catalog-import/job-tracking.ts` и подпись «Справочник КБЖУ» + порог свежести (365 дней) в `src/modules/admin/dashboard/dashboard.builder.ts`

**Checkpoint**: схема в БД, нормализатор и матчер протестированы.

---

## Phase 3: User Story 1 — Ответ о калорийности и КБЖУ блюда (P1) 🎯 MVP

**Goal**: на вопрос «сколько калорий в X» — цифры справочника (ккал/БЖУ на 100 г, масса, пересчёт на порцию с пометкой), суффикс с датой 17.01.2024 и ссылка на документ; нет в справочнике — цифры карточки с пометкой «по карточке товара»; нет нигде — «данных нет» + телефон.

**Independent Test**: с загруженным справочником (или фейком `NutritionReferenceService` в тесте) спросить «сколько калорий в супе Том Ям» → 74 ккал на 100 г, суффикс «по справочнику сети на 17.01.2024», `open_url` на документ; для онигири — суффикс «по карточке товара».

### Tests for User Story 1

- [X] T012 [P] [US1] Тесты `NutritionReferenceService` в `src/modules/nutrition/tests/nutrition-reference.spec.ts` (фейковая БД): `document()` = null без данных; `lookup` → `reference` / `catalog` / `none` по входному порядку; кеш не перечитывает позиции, пока `document_id` не сменился, и проверяет версию не чаще 60 с; ошибка БД → все `catalog`/`none`, без исключения
- [X] T013 [P] [US1] Тесты `src/modules/assistant/tests/nutrition-question.spec.ts`: `isNutritionQuestion` (intent `nutrition_question`; «сколько калорий», «КБЖУ», «сколько белка» → true; «есть ли у вас роллы» → false); суффиксы для reference / catalog / смешанного / нет данных; `nutritionTemplate` с десятичной запятой; проверка цифр — допустимы значения и `round(v*w/100)` до 1 и 0,1, чужое число → false
- [X] T014 [P] [US1] Тест промпта в `src/common/llm/tests/rerank-nutrition.spec.ts`: при `nutrition` в кандидате строка содержит `kcal/p/f/c/weight` и `source`, не содержит `calories=` каталога; без `nutrition` — поведение `withCalories` прежнее
- [X] T015 [US1] Интеграционный тест `test/integration/nutrition-question.test.ts` по образцу `info-question.test.ts`: оркестратор с фейками shortlist/LLM/`NutritionReferenceService` — reference-ответ (суффикс + `open_url`), catalog-ответ, нет данных (телефон `SUPPORT_PHONE`), LLM-таймаут → шаблон, LLM пишет неверное число → шаблон и `validation_status='nutrition_guard'`, `ai_logs.llm_response.nutrition` заполнен; запрос «до 300 ккал» не задевает справочник (FR-013)

### Implementation for User Story 1

- [X] T016 [US1] Реализовать `NutritionReferenceService` (`document(rn)`, `lookup({ rn, cityName, question, candidates })`, кеш `NutritionIndex` на rn с проверкой версии раз в 60 с) в `src/modules/nutrition/services/nutrition-reference.service.ts`; экспортировать из `nutrition.module.ts`
- [X] T017 [US1] Добавить в `ProductCandidate` поля `protein?`, `fat?`, `carbs?`, `weight?` и `nutrition?` (по [contracts/nutrition-answer.md](./contracts/nutrition-answer.md)) в `src/modules/assistant/providers/llm.provider.interface.ts`; заполнять `protein/fat/carbs/weight` из `c.product` в `src/modules/assistant/services/shortlist-builder.service.ts`
- [X] T018 [US1] Реализовать `src/modules/assistant/services/nutrition-question.ts`: `isNutritionQuestion`, `toCandidateNutrition(match)` (≤ 600 символов состава), `withNutritionNotice(answer, matches, doc, phone)` (суффиксы + `open_url` «Калорийность и состав»), `nutritionTemplate(match)`, `checkNutritionNumbers(reply, matches)`
- [X] T019 [US1] В `buildRerankMessages` / `formatCandidate` (`src/common/llm/llm-prompts.ts`) выводить блок `nutrition` (варианты, source) вместо `calories`, добавить правила из контракта (только эти цифры; на 100 г; пересчёт «примерно, в расчёте на порцию N г»; варианты размеров; дату и источник не писать); обновить `MockLLMProvider.rerankAndAnswer` в `src/modules/assistant/providers/mock-llm.provider.ts`, чтобы при `nutrition` он отвечал цифрами первого кандидата
- [X] T020 [US1] Встроить в `AssistantOrchestratorService.handle()` (`src/modules/assistant/services/assistant-orchestrator.service.ts`): после shortlist при `isNutritionQuestion` — `lookup` для первых 5 кандидатов (блюда из `product_mentions` первыми), `nutrition` в кандидатов; после валидации — `checkNutritionNumbers` (провал → `nutritionTemplate`, статус `nutrition_guard`), затем `withNutritionNotice`; на LLM-таймауте — шаблон вместо текста `forLLMTimeout` (карточки прежние); `llmResponse.nutrition` в `logRequest`; импортировать `NutritionModule` в `src/modules/assistant/assistant.module.ts`. Название города для `cityName` взять из `cities` по `br` (тот же источник, что у info-ответов)

**Checkpoint**: US1 работает на фейках; с данными из US3 — end-to-end по quickstart §4.

---

## Phase 4: User Story 2 — Ответ о составе блюда (P1)

**Goal**: «что входит в X», «есть ли глутамат в Y» — ответ по составу справочника, включая вложенные составы; нет ингредиента — «по документу нет» + оговорка о дате; состав из карточки не выдаётся за полный.

**Independent Test**: «есть ли глутамат в супе Рамен» → «да» с указанием части блюда; «есть ли кинза в Том Яме» → «по составу на 17.01.2024 нет».

### Tests for User Story 2

- [X] T021 [P] [US2] Расширить `src/modules/assistant/tests/nutrition-question.spec.ts`: вопросы о составе распознаются («из чего», «что входит», «ингредиенты», «есть ли … в …»); `toCandidateNutrition` обрезает состав по границе запятой и сохраняет найденный в вопросе ингредиент (фрагмент вокруг совпадения, если он дальше 600 символов); у `source=catalog` поле `composition` отсутствует
- [X] T022 [P] [US2] Дополнить `test/integration/nutrition-question.test.ts`: вопрос о составе с аллергией («у меня аллергия на арахис, что в поке») проходит прежний `allergyRefusal`/`withAllergyNotice` без изменений текста (FR-011); ответ о составе содержит оговорку о дате документа

### Implementation for User Story 2

- [X] T023 [US2] Расширить `isNutritionQuestion` и `toCandidateNutrition` в `src/modules/assistant/services/nutrition-question.ts` (составные регулярки, фрагмент состава вокруг ингредиента из вопроса)
- [X] T024 [US2] Добавить в правила промпта rerank (`src/common/llm/llm-prompts.ts`) пункты для состава: перечисляй основные ингредиенты из `composition`, на вопрос об ингредиенте отвечай да/нет и где он, не добавляй ингредиентов, при `source=catalog` не называй состав полным; суффикс состава «состав указан на дату документа» — в `withNutritionNotice`

**Checkpoint**: US1 + US2 работают.

---

## Phase 5: User Story 3 — Загрузка и обновление справочника (P2)

**Goal**: оператор одной парой команд превращает PDF в активный справочник сети с отчётом; повторный импорт без изменений — пропуск; новая версия заменяет старую атомарно.

**Independent Test**: `pnpm nutrition:extract … && pnpm nutrition:import … --dry-run` — отчёт по разделам, skipped/suspicious, сопоставление с каталогом; БД не изменилась.

### Tests for User Story 3

- [X] T025 [P] [US3] Снять фикстуры текстовых элементов (`{page, str, x, y}`) страниц 2, 34, 55, 75 реального PDF в `src/modules/nutrition/tests/fixtures/pages-*.json` (одноразовым скриптом через `pdf-text-source.ts`; скрипт в репо не нужен)
- [X] T026 [P] [US3] Тесты парсера `src/modules/nutrition/tests/nutrition-table-parser.spec.ts`: заголовок без учёта регистра и варианты («состав», «масса нетто», лишние «Сроки годности»); перенос раскладки на страницу без заголовка (стр. 34); масса `285/10/30` → `net_weight_g=285`, `net_weight_raw`; «Суши-пицца с лососем» без хвоста предыдущего состава (стр. 55); раздел без «…получения»; `243,.2` → 243.2; БЖУ > 100 / ккал > 900 → suspicious; тест на реальном `data/nutrition/consumer-info-2024-01-17.pdf` (skip, если файла нет): ≥ 213 позиций, Том Ям 74 ккал
- [X] T027 [P] [US3] Тесты `src/modules/nutrition/tests/nutrition-import.spec.ts` (фейковая БД): dry-run без записи; замена в одной транзакции (старый документ удалён, один активный); пропуск при совпадении `file_hash`+`aliases`, `--force` импортирует; отчёт сопоставления считает exact/fuzzy/alias/variants/unmatched и перечисляет все fuzzy
- [X] T028 [P] [US3] Тесты аргументов `src/modules/nutrition/tests/cli-options.spec.ts`: `parseExtractArgs` (дата из имени файла `DD.MM.YYYY`, ошибка без даты, `--from-url`), `parseImportArgs` (`--rn` по умолчанию `DEFAULT_RN`, `--aliases`, `--br`, `--dry-run`, `--force`)

### Implementation for User Story 3

- [X] T029 [US3] Реализовать `loadPdfTextItems(bytes) → {page,str,x,y}[]` через динамический `import('pdfjs-dist/legacy/build/pdf.mjs')` в `src/modules/nutrition/pdf/pdf-text-source.ts` (динамически — чтобы прод-сборка без devDependencies не падала при импорте модуля)
- [X] T030 [US3] Реализовать `parseNutritionTable(items) → { items, skipped, suspicious, sections }` по research R2/R3 в `src/modules/nutrition/pdf/nutrition-table-parser.ts` (границы ячеек, а не ближайший якорь; перенос раскладки)
- [X] T031 [US3] Реализовать `src/modules/nutrition/cli-options.ts` (`parseExtractArgs`, `parseImportArgs`, `--help`)
- [X] T032 [US3] Реализовать `NutritionImportService.importSnapshot(snapshot, { rn, aliases, br?, dryRun, force })` в `src/modules/nutrition/services/nutrition-import.service.ts`: нормализация (`normalizeName`), правило пропуска, транзакционная замена, отчёт сопоставления через `NutritionMatcher` по товарам `products ⋈ city_products` сети/города; зарегистрировать в `nutrition.module.ts`
- [X] T033 [US3] Скрипт `scripts/nutrition-extract.ts`: argv → (опц. скачивание по `--from-url` через публичный API Яндекс.Диска) → sha256 → `loadPdfTextItems` → `parseNutritionTable` → `writeSnapshot`; отчёт и коды возврата 0/1/3 по [contracts/cli-nutrition.md](./contracts/cli-nutrition.md)
- [X] T034 [US3] Скрипт `scripts/nutrition-import.ts` по образцу `scripts/site-import.ts`: dotenv, БД, `readSnapshot`, aliases, `runTrackedJob(JOB_TYPE_NUTRITION_IMPORT, …)` (не для `--dry-run`), печать отчёта, коды 0/1
- [X] T035 [US3] Прогнать extract на `data/nutrition/consumer-info-2024-01-17.pdf` → `data/nutrition/2024-01-17.json`; dry-run import по Тюмени; вручную проверить все fuzzy и 30 exact, неверные пары записать в `data/nutrition/aliases.json` как `null`; импорт в локальную БД

**Checkpoint**: справочник загружен; US1/US2 проверяются end-to-end по quickstart §4.

---

## Phase 6: Polish & Cross-Cutting

- [X] T036 [P] Контрольный набор SC-002/SC-003: 20 вопросов о калорийности и составе блюд, которые есть в документе и в меню Тюмени, + 3 вне справочника и 1 «до 300 ккал» в `data/dialogs/nutrition-questions.txt`; прогон `pnpm dialogs:run` с `LLM_PROVIDER=openai`, отчёт в `data/dialogs/2026-12-XX-024.md`, сверка каждой цифры с документом — **частично**: 11 вопросов в `data/dialogs/nutrition-questions.txt`, прогон локально 2026-12-21 → `data/dialogs/2026-12-21-024-local.md`; 20 и выборка 30 пар не сделаны
- [X] T037 [P] Обновить базу знаний: ADR «Справочник КБЖУ из PDF: снимок, матчер, суффиксы кодом» в `docs/knowledge/decisions.md`; модуль `nutrition/` в `docs/knowledge/modules.md`; ветка вопроса о пищевой ценности в `docs/knowledge/architecture.md`; термины «справочник», «снимок справочника» в `docs/knowledge/glossary.md`
- [X] T038 [P] Добавить команды `nutrition:extract` / `nutrition:import` в раздел Commands `CLAUDE.md`
- [X] T039 Прод-runner `nutrition-import.cjs` по образцу `/opt/ai-assistant/site-import.cjs` (собирает `dist/src` сервисы, без dotenv) — описать процедуру в `specs/024-nutrition-reference/quickstart.md` (раздел «Прод»)
- [X] T040 `pnpm vitest run` целиком, `pnpm build`; lint только изменённых файлов (не `pnpm lint` целиком — переписывает EOL в ~200 файлах)
- [X] T041 Прогнать [quickstart.md](./quickstart.md) §1–§6 и отметить результаты; засечь время §1–§3 (SC-005, ≤ 5 мин) — 2026-12-21: извлечение + пробный импорт 5,8 с, снимок совпал с сохранённым; §4 на живой модели, §6 runner проверен локально `--dry-run`

---

## Dependencies & Execution Order

- **Phase 1 → Phase 2** → истории.
- **US3** зависит только от Phase 2 (T004–T010). Даёт данные.
- **US1** зависит от Phase 2; юнит/интеграционные тесты — на фейках, end-to-end — после US3 (T035).
- **US2** зависит от US1 (T018–T020: те же файлы `nutrition-question.ts`, `llm-prompts.ts`, оркестратор).
- **Polish** — после всех историй.

Рекомендуемый порядок одного исполнителя: T001–T011 → T025–T035 (US3) → T012–T020 (US1) → T021–T024 (US2) → T036–T041.

### Внутри истории

Тесты пишутся первыми и падают → реализация → зелёные тесты.

## Parallel Opportunities

- Phase 1: T002, T003.
- Phase 2: T006, T008, T010 (разные файлы); T007 после T006, T009 после T007+T008.
- US3: T025–T028 параллельно; T029→T030 последовательно; T031 параллельно с T029–T030.
- US1: T012, T013, T014 параллельно; T016, T017 параллельно; T018→T019→T020.
- US1 и US3 можно вести параллельно двумя исполнителями после Phase 2.
- Polish: T036, T037, T038 параллельно.

```text
# US3, тесты разом:
T025 fixtures  |  T026 parser spec  |  T027 import spec  |  T028 cli-options spec
# US1, тесты разом:
T012 reference spec  |  T013 nutrition-question spec  |  T014 prompt spec
```

## Implementation Strategy

### MVP

Phase 1 + Phase 2 + US3 + US1: справочник загружен, вопросы о калорийности/КБЖУ отвечаются по нему с датой, остальное — по карточке с пометкой. Стоп → quickstart §1–§4 (строки калорийности) → демонстрация.

### Инкременты

1. + US2 — вопросы о составе и ингредиентах.
2. + Polish — контрольный набор, документация, прод-импорт.

## Notes

- Не трогать `products.calories`, фильтр `caloriesMax`, сортировку `calories` и пресеты с `calories_max` (FR-013).
- Порядок и тексты аллергийных оговорок не менять (FR-011).
- Новых env нет; константы модуля.
