# Implementation Plan: Подсказки по нескольким группам блюд

**Branch**: `027-preset-category-groups` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/027-preset-category-groups/spec.md`

## Summary

Подсказка получает необязательный список групп блюд (`payload.category_groups`: раздел меню и/или основы слов названия). Шортлист собирается по кругу из групп после одного общего поиска, так что одна многочисленная группа не вытесняет остальные. Кандидаты помечаются группой, модель просят брать разные группы, код страхует «≥ 2 групп». В общий промпт rerank добавляется запрет на выдуманные свойства блюд (температура доставки, приготовление) и на «этого нет в меню» без вопроса гостя. Подробности решений — [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript, Node ≥ 22

**Primary Dependencies**: NestJS 10, Drizzle ORM, pgvector

**Storage**: PostgreSQL; без миграций — группы в JSON `assistant_suggestions.payload`

**Testing**: Vitest (unit `src/**/*.spec.ts`, integration `test/**/*.test.ts`)

**Target Platform**: Linux-сервер (docker compose на проде)

**Project Type**: web-service (модульный монолит)

**Performance Goals**: ответ подсказки с группами не медленнее обычной: 1 эмбеддинг, 1 векторный + 1 ключевой поиск, N запросов каталога (N ≤ 5)

**Constraints**: подсказки без групп дают прежний шортлист (SC-004); эндпоинт всегда отвечает (ошибка группы → пропуск группы)

**Scale/Scope**: 1–2 подсказки с группами, ~300 блюд на город

## Constitution Check

`.specify/memory/constitution.md` — незаполненный шаблон, гейтов нет. Соблюдаются соглашения CLAUDE.md: конфиг не меняется, схема БД не меняется, ADR добавляется в `docs/knowledge/decisions.md`.

## Project Structure

### Documentation (this feature)

```text
specs/027-preset-category-groups/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/suggestion-payload.md
└── tasks.md          # /speckit-tasks
```

### Source Code (repository root)

```text
src/modules/catalog/services/catalog.service.ts          # CatalogFilters.nameWords + фильтр
src/modules/rag/services/hybrid-retriever.service.ts      # retrieveGroups(): один поиск, выборка по группам
src/modules/assistant/services/shortlist-builder.service.ts  # resolve групп, round-robin, candidate.group
src/modules/assistant/services/category-groups.ts         # тип CategoryGroup, interleave, ensureGroupVariety (чистые функции)
src/modules/assistant/providers/llm.provider.interface.ts # ProductCandidate.group
src/modules/assistant/services/assistant-orchestrator.service.ts  # groups из payload, user_request = заголовок, страховка ≥2 групп
src/common/llm/llm-prompts.ts                              # group=..., правило групп, запрет домыслов
src/modules/suggestions/services/suggestion-eligibility.service.ts  # показ по любой группе
src/modules/admin-config/dto/create-suggestion.dto.ts      # CategoryGroupDto
seeds/suggestions.seed.ts                                  # hot_food с группами
docs/knowledge/decisions.md                                # ADR-0xx
```

Тесты рядом с модулями (`src/modules/*/tests/*.spec.ts`) и интеграционный в `test/integration/`.

**Structure Decision**: изменения в существующих модулях; новый файл только для чистых функций групп, чтобы тестировать их без Nest.

## Complexity Tracking

Нарушений нет.
