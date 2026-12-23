# Tasks: Подсказки по нескольким группам блюд

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/suggestion-payload.md](contracts/suggestion-payload.md)

**Tests**: да — баг с прода, каждое поведение закрывается тестом до кода (TDD, как в 026).

## Phase 1: Setup

- [x] T001 Создать чистый модуль групп `src/modules/assistant/services/category-groups.ts`: тип `CategoryGroup { label; category?; name_words? }`, `parseCategoryGroups(payload)` (отбрасывает группы без `label` или без `category` и `name_words`)

## Phase 2: Foundational

- [x] T002 [P] Тест фильтра `nameWords` в `src/modules/catalog/tests/catalog-name-words.spec.ts`: префикс слова, регистр, ё/е («запеч» ловит «Запечённый», «запеченная»; «суп» не ловит «Салат»; пустой список — без фильтра)
- [x] T003 Добавить `nameWords?: string[]` в `CatalogFilters` и фильтр в `findByCity` в `src/modules/catalog/services/catalog.service.ts`
- [x] T004 [P] Добавить `group?: string` в `ProductCandidate` в `src/modules/assistant/providers/llm.provider.interface.ts`

## Phase 3: User Story 1 — подсказка по нескольким группам (P1) 🎯 MVP

**Goal**: шортлист подсказки с группами содержит блюда каждой непустой группы поровну; ответ — минимум из двух групп.

**Independent Test**: подсказка с 4 группами, одна из которых — 25 роллов, остальные по 5–10 блюд → в шортлисте все группы, ни одна > 40%; карточки из ≥ 2 групп.

- [x] T005 [P] [US1] Тесты чистых функций в `src/modules/assistant/tests/category-groups.spec.ts`: `interleaveGroups` (round-robin, дедуп по id — блюдо у первой группы, места пустой группы уходят другим, лимит 30), `ensureGroupVariety` (все карточки из одной группы → последняя заменяется лучшим кандидатом другой группы; есть свободное место → добавляется; одна группа в шортлисте → без изменений)
- [x] T006 [US1] Реализовать `interleaveGroups` и `ensureGroupVariety` в `src/modules/assistant/services/category-groups.ts`
- [x] T007 [P] [US1] Тест `retrieveGroups` в `src/modules/rag/tests/hybrid-retriever.spec.ts`: один вызов `embedQuery`, один векторный и один ключевой поиск; на группу — `findByCity` с фильтром группы и фильтрами гостя; все блюда группы присутствуют даже вне хитов поиска
- [x] T008 [US1] Реализовать `HybridRetrieverService.retrieveGroups(input, groupFilters[])` в `src/modules/rag/services/hybrid-retriever.service.ts` (возвращает список кандидатов на группу, отсортированный по score; общий скоринг вынести, чтобы `retrieve` не менялся)
- [x] T009 [P] [US1] Тесты шортлиста в `src/modules/assistant/tests/shortlist-builder.spec.ts`: с группами — резолв категорий, пропуск несопоставленной группы с warn, все группы пропущены → прежний путь; candidate.group = label; без групп — прежний вызов `retrieve` (SC-004)
- [x] T010 [US1] В `ShortlistBuilderService.buildWithContext` принять `categoryGroups?: CategoryGroup[]`: резолв через `CategoryResolverService`, `retrieveGroups`, `interleaveGroups`, `excluded_product_names` как раньше, проставить `group` в `src/modules/assistant/services/shortlist-builder.service.ts`
- [x] T011 [US1] В оркестраторе `src/modules/assistant/services/assistant-orchestrator.service.ts`: читать `parseCategoryGroups(payload)`, передавать в шортлист; для подсказки с группами `user_request` = заголовок подсказки без эмодзи; после валидации — `ensureGroupVariety` (до гидрации карточек)
- [x] T012 [US1] В `formatCandidate` выводить `group=...`; при наличии групп добавлять в system-промпт правило «блюда разбиты по group, выбирай из разных групп» в `src/common/llm/llm-prompts.ts`; тест в `src/common/llm/tests/rerank-groups.spec.ts`
- [x] T013 [US1] Интеграционный тест `test/integration/preset-category-groups.test.ts`: подсказка `hot_food` с группами на тестовом каталоге (роллы «запеченный» ×20, супы, ВОК, закуски, салат) → в шортлисте все 4 группы, салата нет, карточки ≥ 2 групп

**Checkpoint**: US1 работает и тестируется отдельно.

## Phase 4: User Story 2 — без выдуманных свойств (P1)

**Goal**: модель не говорит о температуре доставки, приготовлении сверх данных и «этого нет в меню».

**Independent Test**: system-промпт rerank содержит правила; тест стиля ловит их наличие.

- [x] T014 [P] [US2] Тест в `src/common/llm/tests/llm-prompts-style.spec.ts`: промпт запрещает утверждения о температуре доставки и приготовлении сверх названия и состава, запрещает «нет в меню/подборке» без вопроса гостя, слово «подборка» в списке запретных вместо «в меню»
- [x] T015 [US2] Добавить правила в `buildRerankMessages` в `src/common/llm/llm-prompts.ts`; правило «если подходят не все запрошенные блюда» ограничить словами гостя

## Phase 5: User Story 3 — настройка групп администратором (P2)

**Goal**: группы задаются в payload; подсказка видна, если хоть одна группа не пуста.

**Independent Test**: eligibility для payload с группами: все пустые → false; одна непустая → true; без групп — прежняя проверка.

- [x] T016 [P] [US3] Тест в `src/modules/suggestions/tests/suggestion-eligibility.spec.ts` для групп (см. Independent Test)
- [x] T017 [US3] Проверка групп в `checkProducts` в `src/modules/suggestions/services/suggestion-eligibility.service.ts`
- [x] T018 [P] [US3] `CategoryGroupDto` и `category_groups?` в `SuggestionPayloadDto` в `src/modules/admin-config/dto/create-suggestion.dto.ts`
- [x] T019 [US3] `hot_food` с группами (пример из data-model.md) в `seeds/suggestions.seed.ts`; обновить `src/modules/suggestions/tests/suggestion-seed.spec.ts`, если он проверяет payload

## Phase 6: Polish

- [x] T020 ADR в `docs/knowledge/decisions.md` (группы в payload, не в slots; round-robin после одного поиска; страховка ≥ 2 групп); абзац о группах подсказок в `docs/knowledge/architecture.md`
- [x] T021 `pnpm test` целиком, `pnpm build`, eslint только по изменённым файлам
- [x] T022 После выкладки: обновить payload `hot_food` на проде и пройти [quickstart.md](quickstart.md)

## Phase 7: User Story 4 — просьба горячего текстом (P1)

**Goal**: текст «горячее» работает как подсказка, с отказами и «только» по группам.

**Independent Test**: «Добавь что-нибудь горячее» → ≥ 2 группы; «…но без супов» → ни одного супа; «горячее, только вок» → только ВОК.

- [x] T023 [P] [US4] Тесты `hotFoodGroups` в `src/modules/assistant/tests/category-groups.spec.ts`: не горячее → null; общая просьба → все группы; «без супов», «кроме вока», «не хочу роллы», «только не закуски» → группа убрана; «горячий суп», «только вок» → одна группа; отказ от всех → пусто
- [x] T024 [US4] Реализовать `hotFoodGroups(message, groups)` в `src/modules/assistant/services/category-groups.ts`
- [x] T025 [US4] В оркестраторе для текстового запроса о блюдах: загрузить `hot_food` сети, применить `hotFoodGroups`, снять `slots.category`, взять `retrieval_query` пресета; пусто после отказов → ответ без карточек в `src/modules/assistant/services/assistant-orchestrator.service.ts`
- [x] T026 [US4] Интеграционный тест в `test/integration/preset-category-groups.test.ts`: «без супов» → в шортлисте нет супов
- [ ] T027 [US4] Прод: те два вопроса текстом (SC-006)

## Dependencies

- T001 → T005/T006, T009–T011, T016–T019
- T002 → T003 → T008, T017
- T004 → T010, T012
- T007 → T008 → T010 → T011 → T013
- US2 (T014–T015) независима от US1, кроме общего файла `llm-prompts.ts` с T012 — делать последовательно
- US3 зависит от T001, T003

## Parallel Examples

- После T001: T002, T004, T005, T007, T014, T016, T018 — разные файлы.
- US1: T005 ∥ T007 ∥ T009 (тесты), затем T006 ∥ T008, затем T010 → T011.

## Implementation Strategy

MVP — US1 + US2 (обе P1, одна выкладка): именно они закрывают баг с прода. US3 (показ подсказки и DTO) — в той же ветке, мелкие правки. Быстрый фикс payload на проде остаётся до выкладки.
