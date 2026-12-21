# Implementation Plan: Справочник калорийности и состава блюд

**Branch**: `024-nutrition-reference` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/024-nutrition-reference/spec.md`

## Summary

Официальный PDF сети «Информация для потребителя» (126 стр., 224 позиции: БЖУ, ккал, кДж на 100 г, полный состав, масса нетто) разбирается офлайн-CLI `pnpm nutrition:extract` (pdfjs-dist, разбор таблицы по координатам) в снимок `data/nutrition/<date>.json`. CLI `pnpm nutrition:import` загружает снимок в новые таблицы `nutrition_documents` / `nutrition_items`, атомарно заменяя активную версию сети, и печатает отчёт сопоставления с каталогом.

В ответе ассистента товарный путь (shortlist → rerank → карточки) сохраняется. Для вопроса о калорийности или составе кандидаты обогащаются данными справочника, а если блюда в справочнике нет, данными карточки с явной пометкой (Q1 B). Дату и источник добавляет код, а цифры в тексте модели сверяются с источником. Подбор «лёгких» блюд не меняется (Q2 A).

## Technical Context

**Language/Version**: TypeScript 5.x, Node >= 22

**Primary Dependencies**: NestJS 10 + Fastify, Drizzle ORM. **Новая**: `pdfjs-dist` (legacy build, **devDependency**: нужна только `nutrition:extract` на машине оператора)

**Storage**: PostgreSQL + pgvector (векторы не используются). Две новые таблицы, одна миграция через `pnpm db:generate`

**Testing**: Vitest. Юнит-тесты разбора на фикстуре — текстовые элементы 3–4 страниц PDF, сохранённые в JSON (`{str,x,y}`), чтобы не держать бинарник в тестах. Плюс один тест на реальном PDF из `data/nutrition/`, пропускается, если файла нет. Тесты нормализатора и матчера на парах из замера. Тесты оркестратора на фейках, как `info-answer.spec.ts`

**Target Platform**: Linux-контейнер (compose). Извлечение — рабочая станция оператора

**Project Type**: модульный монолит + два CLI в `scripts/`

**Performance Goals**: вопрос о калорийности — то же число вызовов модели, что у товарного пути (parseIntent + rerank). Промпт rerank растёт не больше чем на ~3 000 символов (5 кандидатов × ≤ 600 символов состава). Поиск по справочнику в памяти, без запросов к БД на горячем пути, кроме проверки версии раз в 60 с

**Constraints**:
- на проде нет `scripts/` и devDependencies, импорт снимка идёт через CJS-runner в контейнере;
- ADR-005: эндпоинт всегда отвечает;
- аллергия и диета: порядок `allergyRefusal` и тексты оговорок не меняются;
- `products.calories` не трогаем (FR-013).

**Scale/Scope**: 1 документ на сеть, ~224 позиции. Затронуты: новый модуль `nutrition`, `assistant` (оркестратор, промпт rerank, валидатор), `catalog` (shortlist отдаёт БЖУ и вес), `database/schema`, `scripts/`, `data/nutrition/`, `admin/dashboard` и `catalog-import/job-tracking` (тип job).

## Constitution Check

`.specify/memory/constitution.md` не заполнен (шаблон). Гейты — конвенции `CLAUDE.md` и ADR из `docs/knowledge/decisions.md`:

| Гейт | Статус |
|------|--------|
| БД только через `@Inject(DATABASE_TOKEN)`, схема в `src/database/schema`, миграция через `db:generate` | PASS — `nutrition.ts`, миграция генерируется |
| Env через Zod `configuration.ts` | PASS — новых env нет; константы модуля (`NUTRITION_MAX_CANDIDATES`, TTL 60 с) |
| Эндпоинт всегда отвечает (ADR-005) | PASS — ошибка `lookup` → `source: 'catalog'`/`'none'`; таймаут → шаблон из данных |
| Два LLM-слоя не смешивать (ADR-001) | PASS — меняется только промпт-билдер rerank в `common/llm`; новых методов `LLMProvider` нет |
| Логика CLI в `src/`, скрипт — обёртка (ADR-009) | PASS — `scripts/nutrition-*.ts` только argv/печать |
| Снимок в репозитории, прод без инструмента сбора (ADR про `site:crawl`) | PASS — повторено |
| Mock-by-default (ADR-006) | PASS — путь работает с `MockLLMProvider`: суффиксы, шаблон и журнал детерминированы |
| `import_jobs` для CLI-прогонов (ADR 023) | PASS — `nutrition_import` через `runTrackedJob()` |
| Тесты рядом с модулем | PASS |

Нарушений нет. Новая зависимость обоснована в [research.md R1](./research.md#r1-извлечение-текста-из-pdf).

**Post-design re-check**: PASS. Дизайн не добавил ни сервисов вне модуля, ни env, ни изменений `ai_logs`: журнал пишется в существующий `llm_response`.

## Project Structure

### Documentation (this feature)

```text
specs/024-nutrition-reference/
├── plan.md
├── spec.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── cli-nutrition.md
│   └── nutrition-answer.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
src/database/schema/
└── nutrition.ts                         # nutrition_documents, nutrition_items (+ index.ts re-export)

src/modules/nutrition/
├── nutrition.module.ts                  # exports NutritionReferenceService
├── pdf/
│   ├── pdf-text-source.ts               # pdfjs → {page, str, x, y}[] (dynamic import, devDep)
│   └── nutrition-table-parser.ts        # pure: элементы → строки (R2, R3)
├── snapshot.ts                          # read/validate/write снимка
├── name-normalizer.ts                   # pure: R4 нормализация, city_mark, size_cm, in_set
├── nutrition-matcher.ts                 # pure: товар → позиции (exact / fuzzy / alias / variants)
├── services/
│   ├── nutrition-import.service.ts      # транзакционная замена + отчёт
│   └── nutrition-reference.service.ts   # кеш индекса на rn, document(), lookup()
├── cli-options.ts
└── tests/
    ├── fixtures/pages-*.json            # текстовые элементы страниц 2, 34, 55, 75
    ├── nutrition-table-parser.spec.ts
    ├── name-normalizer.spec.ts
    ├── nutrition-matcher.spec.ts
    ├── nutrition-import.spec.ts
    └── nutrition-reference.spec.ts

src/modules/assistant/services/
├── nutrition-question.ts                # isNutritionQuestion, суффиксы, шаблон, проверка цифр
└── assistant-orchestrator.service.ts    # обогащение кандидатов, суффиксы/actions, журнал
src/modules/assistant/providers/llm.provider.interface.ts   # ProductCandidate.nutrition?
src/modules/assistant/services/shortlist-builder.service.ts # protein/fat/carbs/weight кандидату
src/common/llm/llm-prompts.ts            # formatCandidate(nutrition), правила промпта
src/modules/admin/dashboard/dashboard.builder.ts  # подпись типа job `nutrition_import`
src/modules/catalog-import/job-tracking.ts         # тип job `nutrition_import`

scripts/
├── nutrition-extract.ts
└── nutrition-import.ts

data/nutrition/
├── consumer-info-2024-01-17.pdf         # исходник (уже в репо)
├── 2024-01-17.json                      # снимок
└── aliases.json                         # ручные псевдонимы, начинается с {}
```

**Structure Decision**: отдельный модуль `nutrition`, по образцу `site-knowledge`. Чистые функции (парсер, нормализатор, матчер) отделены от Nest-сервисов и тестируются без БД. `AssistantModule` импортирует `NutritionModule`. Цикла нет: `nutrition` от `assistant` не зависит.

## Ключевые решения

См. [research.md](./research.md):
- R1: pdfjs-dist, разбор по координатам;
- R2: перенос раскладки колонок на страницы без заголовка, границы ячеек вместо ближайшего якоря;
- R4: детерминированный матчер, высокий порог, `aliases.json`;
- R5: снимок в git, два CLI;
- R6: обогащение кандидатов rerank, а не отдельный путь без карточек; дата и источник добавляет код; проверка цифр;
- R7: кеш индекса в памяти с проверкой версии.

## Риски

| Риск | Мера |
|---|---|
| Документ 2024 года покрывает ~¼ каталога | Q1 B: запасной вариант из карточки; отчёт `unmatched`; SC-004 без процента |
| Ложное сопоставление даёт чужие цифры | высокий порог, все `fuzzy` в отчёте на ручную проверку, `aliases.json` с `null` |
| Модель всё равно добавляет цифры | проверка цифр → шаблон, `nutrition_guard` в журнале |
| Длинные составы раздувают промпт и латентность | ≤ 5 кандидатов, состав ≤ 600 символов |
| Новая версия PDF с другой вёрсткой | раскладка ищется по заголовкам; код 3 при `skipped > 5%`; тест на реальном файле |

## Complexity Tracking

Нарушений Constitution Check нет — раздел не заполняется.
