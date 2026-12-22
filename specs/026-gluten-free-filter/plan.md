# Implementation Plan: Подбор блюд без глютена

**Branch**: `026-gluten-free-filter` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/026-gluten-free-filter/spec.md`

## Summary

Глютен и соевый соус становятся понятиями словаря исключений (`ingredient-exclusions.ts`). Для них состав проверяется по двум источникам: по справочнику КБЖУ и состава (spec 024) и по каталогу. Если маркер есть хотя бы в одном, блюдо исключается. Порции соевого соуса в комплекте при проверке не учитываются. Соусы с нераскрытым составом исключают блюдо, если у него нет полного состава в справочнике. Запрос без глютена включает аллергийный режим. Все прошедшие фильтр блюда города попадают в кандидаты, а не только хиты поиска. Пустой ответ не советует снять ограничения.

## Technical Context

**Language/Version**: TypeScript 5, Node 22

**Primary Dependencies**: NestJS 10, Drizzle ORM

**Storage**: PostgreSQL 15 + pgvector. Новых таблиц нет: читаются `products`, `nutrition_items`.

**Testing**: Vitest (unit `src/**/*.spec.ts`)

**Target Platform**: Linux server (docker compose на проде)

**Project Type**: web-service (модульный монолит)

**Performance Goals**: подбор без глютена не медленнее обычного подбора с исключениями (SC-006). Сопоставление ~300 названий со справочником в памяти занимает миллисекунды.

**Constraints**: Endpoint всегда отвечает, ошибки справочника не ломают подбор (`compositions` не бросает исключений).

**Scale/Scope**: ~290 товаров сети, 248 позиций справочника, ~150 товаров в городе.

## Constitution Check

`.specify/memory/constitution.md` — незаполненный шаблон, ограничений нет. Действуют соглашения из CLAUDE.md, они соблюдены:

- конфигурация не меняется;
- миграций нет;
- алиас `@/` не нужен;
- ADR будет добавлен (ADR-036).

Гейт пройден до исследования и после дизайна.

## Project Structure

### Documentation (this feature)

```text
specs/026-gluten-free-filter/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/gluten-answer.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/modules/catalog/
├── ingredient-exclusions.ts          # понятия глютен / соевый соус, reference, порции соуса
├── catalog.module.ts                 # imports NutritionModule
├── services/catalog.service.ts       # прикрепить reference к товарам и индексу сетов
└── tests/ingredient-exclusions.spec.ts
src/modules/nutrition/
├── services/nutrition-reference.service.ts  # compositions(rn, br, names)
└── tests/nutrition-reference.spec.ts
src/modules/rag/services/hybrid-retriever.service.ts   # весь отфильтрованный каталог в кандидаты
src/modules/assistant/services/
├── message-exclusions.ts             # безглютеновый, целиакия, глютен-фри
├── intent-slot-parser.service.ts     # allergy_risk при глютене
├── allergy-policy.ts                 # isAllergyRequest, фраза о соевом соусе в комплекте
└── assistant-orchestrator.service.ts # пустой ответ для глютена
src/modules/assistant/tests/          # спеки message-exclusions, allergy-policy, orchestrator
docs/knowledge/decisions.md           # ADR-036
data/dialogs/026-gluten.txt           # проверочные вопросы
```

**Structure Decision**: Существующий модульный монолит, новых модулей нет. Единственная новая зависимость между модулями: `CatalogModule` → `NutritionModule`. Цикла нет, потому что `NutritionModule` зависит только от БД.

## Complexity Tracking

Нарушений нет.
