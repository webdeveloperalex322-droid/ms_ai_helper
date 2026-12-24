# Implementation Plan: Больше разделов и блюд в ответе подсказки с группами

**Branch**: `main` (без отдельной ветки) | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/029-group-answer-limits/spec.md`

## Summary

Подсказка с `category_groups` отвечает блюдами из 4–5 разделов, до 6 блюд в каждом (до 30 карточек). Модель выбирает до 10 блюд и пишет текст, код (`applyGroupLimits`) приводит выбор к лимитам и добирает разделы и блюда из шортлиста. Шортлист с группами растёт до `групп × 6` (≤ 60). Лимиты — три новые колонки `admin_rules`, видны и проверяются в админке «Правила ответов», читаются на каждый ответ подсказки с группами и входят в отпечаток кэша. Ответы без групп не меняются.

## Technical Context

**Language/Version**: TypeScript, Node ≥ 22

**Primary Dependencies**: NestJS 10 + Fastify, Drizzle ORM, AdminJS 7 (`@adminjs/sql`)

**Storage**: PostgreSQL (pgvector), таблица `admin_rules` (+3 колонки)

**Testing**: Vitest (unit `src/**/*.spec.ts`, integration `test/**/*.test.ts`)

**Target Platform**: Linux-сервер (docker compose), выкладка push в main

**Project Type**: web-service (REST API + админка)

**Performance Goals**: время ответа подсказки с группами без кэша ≤ +30% (SC-005)

**Constraints**: ответ модели укладывается в `LLM_TIMEOUT_MS`; при таймауте — прежний fallback

**Scale/Scope**: 2 подсказки с группами сейчас (`hot_food`, `under_1000`)

## Constitution Check

`.specify/memory/constitution.md` — незаполненный шаблон, гейтов нет. Действуют правила CLAUDE.md: конфиг через Zod (env не добавляем), миграции только `pnpm db:generate`, решения в `docs/knowledge/decisions.md` (ADR-045), тесты Vitest. Нарушений нет; после дизайна — без изменений.

## Project Structure

### Documentation (this feature)

```text
specs/029-group-answer-limits/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── tasks.md            # /speckit-tasks
```

Контрактов нет: формат API не меняется (растёт только число `cards` у подсказок с группами).

### Source Code (repository root)

```text
src/database/schema/admin-rules.ts                         # +3 колонки
src/database/migrations/                                   # pnpm db:generate
src/modules/admin-config/services/admin-rules.service.ts   # getGroupLimits(rn, target)
src/modules/admin/resources/admin-rules.resource.ts        # поля + before-хук проверки
src/modules/admin/resources/group-limits.ts                # чистая проверка значений (новый)
src/modules/admin/admin.module.ts                          # ValidationError в ресурс
src/modules/assistant/services/category-groups.ts          # applyGroupLimits (вместо ensureGroupVariety)
src/modules/assistant/services/shortlist-builder.service.ts # размер шортлиста с группами
src/modules/assistant/services/assistant-orchestrator.service.ts # лимиты → модель, валидатор, applyGroupLimits
src/modules/assistant/assistant.module.ts                  # import AdminConfigModule
src/modules/assistant/providers/llm.provider.interface.ts  # RerankerInput.group_limits
src/common/llm/llm-prompts.ts                              # GROUPS_RULE с числами
src/modules/assistant/services/suggestion-answer-cache.service.ts # rulesState + 3 колонки
docs/knowledge/decisions.md                                # ADR-045
```

**Structure Decision**: всё в существующих модулях; новая только чистая функция проверки значений.

## Complexity Tracking

Нет нарушений.
