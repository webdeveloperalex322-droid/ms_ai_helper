# Tasks: Больше разделов и блюд в ответе подсказки с группами

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [quickstart.md](quickstart.md)

**Tests**: да — TDD по правилам репозитория (тест до кода для чистых функций).

## Phase 1: Setup

- [x] T001 Добавить колонки `minAnswerGroups` (default 4), `maxAnswerGroups` (default 5), `maxCardsPerGroup` (default 6), integer nullable, в src/database/schema/admin-rules.ts
- [x] T002 Сгенерировать миграцию `pnpm db:generate` в src/database/migrations/ и применить локально `pnpm db:migrate`

## Phase 2: Foundational

- [x] T003 Тип `GroupLimits { minGroups, maxGroups, perGroup }` и константа `DEFAULT_GROUP_LIMITS = 4/5/6` в src/modules/assistant/services/category-groups.ts
- [x] T004 Метод `getGroupLimits(rn, target): Promise<GroupLimits>` (пустые поля и нет строки → defaults, ошибка БД → defaults) в src/modules/admin-config/services/admin-rules.service.ts
- [x] T005 Импортировать `AdminConfigModule` в src/modules/assistant/assistant.module.ts и внедрить `AdminRulesService` в оркестратор

## Phase 3: User Story 1 — 4–5 разделов по ≤ 6 блюд (P1) 🎯 MVP

**Goal**: подсказка с группами отвечает блюдами 4–5 разделов, до 6 в каждом; модель выбирает, код добирает.

**Independent Test**: unit-тесты `applyGroupLimits` + запрос подсказкой `under_1000` (quickstart).

- [x] T006 [US1] Тесты `applyGroupLimits` в src/modules/assistant/tests/category-groups.spec.ts: добор разделов до минимума по рангу шортлиста; обрезка раздела до perGroup (первые от модели); отброс разделов сверх максимума (по порядку модели); добор блюд раздела лучшими кандидатами; без повторов; меньше групп в шортлисте → сколько есть; шортлист без групп и пустой выбор → без изменений; reason добавленного = имя группы
- [x] T007 [US1] Реализовать `applyGroupLimits(selected, shortlist, limits)` вместо `ensureGroupVariety` в src/modules/assistant/services/category-groups.ts (тесты T006 зелёные)
- [x] T008 [US1] Размер шортлиста с группами `min(групп × perGroup, 60)`: параметр `groupLimits` в `buildWithContext` в src/modules/assistant/services/shortlist-builder.service.ts (без групп — 30); тест в src/modules/assistant/tests/
- [x] T009 [P] [US1] `group_limits?: GroupLimits` в `RerankerInput` в src/modules/assistant/providers/llm.provider.interface.ts; `GROUPS_RULE` с числами в src/common/llm/llm-prompts.ts; тест в src/common/llm/tests/
- [x] T010 [US1] Оркестратор src/modules/assistant/services/assistant-orchestrator.service.ts: при `categoryGroups.length` читать лимиты (T004), передать в шортлист, модели `max_cards = maxGroups × 2` и `group_limits`, валидатору `maxCards = maxGroups × perGroup`, после валидатора `applyGroupLimits`; без групп — всё как было
- [x] T011 [US1] Интеграционный тест: подсказка с группами → ≥ 4 раздела, ≤ 6 блюд в разделе, ≤ 5 разделов; обычный запрос → ≤ 5 карточек, в test/integration/

## Phase 4: User Story 2 — лимиты в админке (P2)

**Goal**: «Правила ответов» показывают и проверяют три числа; ответы их используют без перезапуска.

**Independent Test**: поставить 2 блюда в разделе → ответ ≤ 2 в разделе.

- [x] T012 [P] [US2] Тесты чистой проверки `validateGroupLimits(payload)` (≥ 1, min ≤ max с учётом defaults, perGroup ≤ 20, пусто → null) в src/modules/admin/tests/group-limits.spec.ts
- [x] T013 [US2] `validateGroupLimits` + `groupLimitsBeforeHook(ValidationError)` в src/modules/admin/resources/group-limits.ts
- [x] T014 [US2] Поля и подписи («Мин. разделов в подсказке с группами», «Макс. разделов в подсказке с группами», «Макс. блюд в разделе») в list/show/edit, хук new/edit в src/modules/admin/resources/admin-rules.resource.ts; передать `ValidationError` в src/modules/admin/admin.module.ts
- [x] T015 [US2] Лимиты в отпечатке кэша: три колонки в `rulesState()` в src/modules/assistant/services/suggestion-answer-cache.service.ts; тест на смену отпечатка

## Phase 5: Polish

- [x] T016 ADR-045 в docs/knowledge/decisions.md; FR-010 spec 027 заменён (пометка)
- [x] T017 `pnpm vitest run` всё, `tsc --noEmit`, lint изменённых файлов
- [ ] T018 Выкладка push main, проверка по quickstart (прод: SC-001..SC-005)

## Dependencies

- T001 → T002 → T004 → T010, T014, T015
- T003 → T006 → T007 → T010
- T008, T009 → T010 → T011
- T012 → T013 → T014
- US2 независима от US1 кроме общей миграции (T001–T002)

## Parallel

- T009 параллельно с T006–T008 (разные файлы)
- T012–T013 параллельно с Phase 3

## Implementation Strategy

MVP = Phase 1–3 (лимиты по умолчанию 4/5/6). Затем US2 (админка), затем Polish и выкладка одним push.
