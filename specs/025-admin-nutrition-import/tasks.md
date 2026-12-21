# Tasks: Импорт справочника КБЖУ из админки

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/)

## Phase 1: Setup

- [X] T001 Перенести `pdfjs-dist` из devDependencies в dependencies в `package.json` (`pnpm-lock.yaml` обновить)

## Phase 2: Foundational

- [X] T002 Вынести сборку снимка из `scripts/nutrition-extract.ts` в `src/modules/nutrition/pdf/pdf-snapshot.ts` (`buildSnapshotFromPdf(bytes, { title, date, sourceUrl })` → `{ snapshot, pages, sections }`); скрипт использует её
- [X] T003 Расширить `nutritionImportJobOutcome` в `src/modules/nutrition/import-job.ts`: `source`, `fileName`, `exact/fuzzy/alias/variants/products`, списки `skippedRows`, `suspiciousRows`, `fuzzyPairs`, `unmatchedNames` (≤ 300); `scripts/nutrition-import.ts` и `scripts/nutrition-import.prod.cjs` передают `source: 'cli'`

## Phase 3: User Story 1 — Загрузка нового PDF (P1) 🎯 MVP

- [X] T004 [P] [US1] Тесты `src/modules/nutrition/tests/nutrition-pdf-import.spec.ts`: успешный импорт вызывает `importSnapshot` с `force: true` и алиасами действующего документа, пишет `import_jobs` через `runTrackedJob`; дата из имени файла (`dateFromFileName`)
- [X] T005 [US1] `NutritionPdfImportService` в `src/modules/nutrition/services/nutrition-pdf-import.service.ts`: `importPdf({ bytes, fileName, date, rn })`, `status(rn)`; экспорт из `nutrition.module.ts`
- [X] T006 [US1] Маршрут `src/modules/admin/nutrition-import.route.ts`: `POST /admin/api/nutrition/import`, парсер `application/pdf` (buffer, `bodyLimit` 10 МБ), проверка `request.session.adminUser`, коды 200/400/401/409/500 по контракту; регистрация в `admin.module.ts` после `buildAuthenticatedRouter`
- [X] T007 [US1] Ресурс `src/modules/admin/resources/nutrition-documents.resource.ts`: навигация «Настройки», подпись «Справочник КБЖУ», только просмотр, действие `import` (GET → `status`) с компонентом `NutritionImport`; подпись ресурса через `locale.translations`
- [X] T008 [US1] Компонент `src/modules/admin/components/nutrition-import.tsx`: текущий документ, выбор файла, дата из имени файла, кнопка «Импортировать» (блокируется на время запроса), отправка `fetch` с `credentials: 'same-origin'`; подключить в `admin.module.ts` через `componentLoader`

## Phase 4: User Story 2 — Итог импорта (P1)

- [X] T009 [US2] В компоненте показать итог ответа и последнего запуска из `status().lastJob`: числа, пропущенные строки, подозрительные, нечёткие пары, без пары (сворачиваемые списки)

## Phase 5: User Story 3 — Защита от испорченного файла (P2)

- [X] T010 [P] [US3] Тесты в `nutrition-pdf-import.spec.ts`: не PDF, пустой файл, > 10 МБ, неверная/будущая дата, 0 строк, > 5 % пропусков → `NutritionPdfImportError`, `importSnapshot` не вызван, запуск записан `failed`; второй параллельный вызов → «уже идёт»
- [X] T011 [US3] Проверки и лок в `NutritionPdfImportService` по [research.md R5–R6](./research.md)
- [X] T012 [P] [US3] Тесты разбора запроса маршрута (`src/modules/admin/tests/nutrition-import.route.spec.ts`): без сессии 401, не тот Content-Type 415/400, ошибка сервиса → код и текст

## Phase 6: Polish

- [X] T013 Документация: ADR-034 в `docs/knowledge/decisions.md`, `modules.md` (admin, nutrition), `CLAUDE.md` (импорт из админки), quickstart 024 §6 (ссылка на админку)
- [X] T014 `pnpm vitest run`, `pnpm build`, eslint только по изменённым файлам
- [X] T015 Прогнать [quickstart.md](./quickstart.md) §1–§4 на локальном сервере: импорт через маршрут с cookie сессии, отказы, ответ ассистента; проверить, что админка собирает компонент (`.adminjs/bundle.js`)

## Dependencies

T001 → T002 → T003 → T005 → (T006, T007) → T008 → T009; T010/T011 расширяют T005; T013–T015 в конце.
