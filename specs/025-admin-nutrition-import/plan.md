# Implementation Plan: Импорт справочника КБЖУ из админки

**Branch**: `025-admin-nutrition-import` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

В группе «Настройки» AdminJS появляется ресурс «Справочник КБЖУ» (таблица `nutrition_documents`) с действием «Импортировать». Действие открывает свой React-компонент: текущий документ, итог последнего импорта, выбор PDF, дата документа и кнопка. Файл уходит телом `application/pdf` на отдельный маршрут Fastify `POST /admin/api/nutrition/import`, проверяющий сессию AdminJS. Новый `NutritionPdfImportService` в модуле `nutrition/` проверяет файл, разбирает его тем же кодом, что `nutrition:extract`, переносит алиасы действующего документа и вызывает `NutritionImportService.importSnapshot(..., force: true)` внутри `runTrackedJob`. Подробный итог пишется в `import_jobs.stats` и читается страницей.

## Technical Context

**Language/Version**: TypeScript 5, Node 22
**Primary Dependencies**: NestJS 10 + Fastify 4, AdminJS 7 (`@adminjs/fastify`, `@adminjs/sql`), Drizzle ORM, pdfjs-dist 4.10 (переезжает из devDependencies в dependencies)
**Storage**: PostgreSQL — существующие `nutrition_documents`, `nutrition_items`, `import_jobs`; схема не меняется
**Testing**: Vitest (unit для сервиса и валидации запроса)
**Target Platform**: Linux-контейнер `node:22-alpine` за nginx (`client_max_body_size 10m`, `proxy_read_timeout 60s`)
**Project Type**: веб-сервис (backend + AdminJS)
**Performance Goals**: разбор PDF 126 страниц ≈ 5 с, замена ≈ 0,5 с — укладывается в 60 с прокси
**Constraints**: тело ≤ 10 МБ; один импорт одновременно; без новых env
**Scale/Scope**: один документ на сеть, ~250 позиций

## Constitution Check

`.specify/memory/constitution.md` не заполнен. Гейты — конвенции `CLAUDE.md` и ADR:

| Гейт | Статус |
|------|--------|
| БД через `@Inject(DATABASE_TOKEN)`, схема и миграции через drizzle-kit | PASS — схема не меняется |
| Env через Zod `configuration.ts` | PASS — новых env нет, лимиты — константы модуля |
| Логика в `src/`, скрипт/маршрут — обёртка | PASS — маршрут только читает тело и сессию, логика в `NutritionPdfImportService` |
| `import_jobs` для каждого запуска (ADR-032) | PASS — `runTrackedJob(JOB_TYPE_NUTRITION_IMPORT)`, отказы тоже пишутся |
| Админка за аутентификацией | PASS — маршрут проверяет `request.session.adminUser`; cookie `sameSite=lax` + `Content-Type: application/pdf` закрывают межсайтовую отправку |

**Post-design re-check**: PASS.

## Project Structure

### Documentation (this feature)

```text
specs/025-admin-nutrition-import/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/admin-nutrition-import.md
├── quickstart.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code

```text
src/modules/nutrition/
├── pdf/pdf-snapshot.ts                       # NEW: bytes → snapshot (общий для CLI и админки)
├── services/nutrition-pdf-import.service.ts  # NEW: проверки, лок, алиасы, runTrackedJob, status()
├── import-job.ts                             # подробный итог в stats
└── tests/nutrition-pdf-import.spec.ts        # NEW
scripts/nutrition-extract.ts                  # использует pdf-snapshot.ts
src/modules/admin/
├── admin.module.ts                           # ресурс + маршрут POST /admin/api/nutrition/import
├── resources/nutrition-documents.resource.ts # NEW: «Настройки → Справочник КБЖУ», действие import
├── nutrition-import.route.ts                 # NEW: разбор запроса, проверка сессии
└── components/nutrition-import.tsx           # NEW: страница импорта
package.json                                  # pdfjs-dist → dependencies
```

## Ключевые решения

См. [research.md](./research.md): R1 отдельный маршрут вместо загрузки через действие AdminJS, R2 синхронный запрос, R3 итог в `import_jobs.stats`, R4 перенос алиасов, R5 лимит 10 МБ.

## Риски

- pdfjs-dist в прод-образе (+~30 МБ). Альтернатива — разбор вне контейнера — противоречит цели фичи.
- AdminJS собирает компоненты при старте: ошибка в `nutrition-import.tsx` ломает сборку всей админки — проверить локально `admin.watch()` и прод-сборку.

## Complexity Tracking

Нарушений нет.
