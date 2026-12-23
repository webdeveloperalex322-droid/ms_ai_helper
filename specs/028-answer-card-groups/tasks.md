# Tasks: Карточки ответа по разделам меню

**Input**: [plan.md](plan.md), [spec.md](spec.md), [contracts/product-answer-groups.md](contracts/product-answer-groups.md)

**Tests**: да, юнит на раскладку и интеграционный через оркестратор.

## Phase 1: User Story 1 — блюда ответа по разделам (P1) 🎯 MVP

- [x] T001 [P] [US1] Тесты `groupCards` в `src/modules/assistant/tests/card-groups.spec.ts`: порядок меню и порядок карточек внутри группы, связь по slug, подкатегория по названию (регистр), раздел вне справочника после известных, «Другое» в конце, без `order_index` — по первому появлению, пустой ввод (FR-002..FR-004)
- [x] T002 [US1] Реализовать `groupCards` в `src/modules/assistant/services/card-groups.ts`
- [x] T003 [US1] Оркестратор: `handle()` = `answer()` + `groupsFor()`; `groupsFor` читает `products` ответа и справочник `categories` сети, ловит ошибку (FR-006, FR-007) в `src/modules/assistant/services/assistant-orchestrator.service.ts`
- [x] T004 [P] [US1] `CardGroupDto` и `groups` в `src/modules/assistant/dto/product-answer.response.dto.ts` (FR-001)
- [x] T005 [US1] Интеграционный тест в `test/integration/suggestion-answer-cache.test.ts`: группы есть у свежего ответа и у ответа из кэша; без карточек `groups: []` (FR-006, SC-003)

## Phase 2: User Story 2 — старые клиенты (P1)

- [x] T006 [US2] Полный прогон `pnpm test`: ожидания по `cards` не менялись (SC-002, FR-005)
- [x] T007 [US2] Тестовый чат `test-client/index.html`: заголовки разделов по `groups`, без `groups` — прежний список (FR-008)

## Phase 3: Polish

- [x] T008 ADR-040 в `docs/knowledge/decisions.md`
- [x] T009 Analyze: FR-001..FR-008 покрыты задачами T001–T007, расхождений spec/plan/tasks нет
- [x] T010 Выкладка на прод (push в `main`, image tag `ai-assistant-app:pre-028`), проверка SC-001 на «🍲 Добавь что-нибудь горячее». 2026-12-23, Адлер: 5 карточек → `ВОК (2)`, `Супы и салаты (2)`, `Закуски (1)`, все карточки в группах; сервисный вопрос → `groups: []`
