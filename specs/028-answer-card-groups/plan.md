# Implementation Plan: Карточки ответа по разделам меню

**Branch**: `028-answer-card-groups` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

## Summary

В конце `AssistantOrchestratorService.handle()` к любому ответу добавляется `groups`. Чистая функция `groupCards(productIds, sections, menu)` раскладывает карточки по разделам. Данные для неё дают два запроса: разделы товаров ответа (`products.category_id`, `category_name`) и справочник разделов сети (`categories` по `rn` и `target`). `cards[]` не трогается.

## Technical Context

**Language/Version**: TypeScript, Node 22, NestJS 10
**Primary Dependencies**: Drizzle ORM
**Storage**: PostgreSQL: таблицы `products` и `categories`, только чтение, без миграций
**Testing**: Vitest: юнит на `groupCards`, интеграционный через оркестратор (`suggestion-answer-cache.test.ts`)
**Constraints**: ответ не должен падать из-за групп (FR-007); +2 лёгких запроса на ответ

## Constitution Check

- Ответ всегда отдаётся: ошибка групп ловится внутри `groupsFor` ✅
- Обратная совместимость API: поле только добавляется ✅
- Миграций нет ✅

## Design

1. `src/modules/assistant/services/card-groups.ts` — `groupCards`, типы `CardGroup`, `ProductSection`, `MenuSection`, `OTHER_GROUP_NAME`.
   - Индексы справочника: по `category_id`, по `slug`, по названию (lowercase, ё→е).
   - Ключ группы: раздел справочника, либо `name:<category_name>`, либо `other`.
   - Сортировка: «Другое» последним, затем `order_index` (нет → ∞), затем первое появление.
2. Оркестратор: прежний `handle()` переименован в private `answer()`, новый `handle()` = `answer()` + `groupsFor(cards, request)`. Так группы получают все пути, включая кэш подсказки и fallback, без правки каждого `return`.
3. `AssistantResponse.groups?` (необязательное внутри, обязательное в типе результата `handle()`), `CardGroupDto` и `groups` в `ProductAnswerResponseDto` для Swagger.
4. Тестовый чат: рендер карточек по `groups` с заголовком раздела, если разделов больше одного. Без `groups` остаётся прежний список.

Подробности решения и его последствия: ADR-040 в `docs/knowledge/decisions.md`.

## Contracts

[contracts/product-answer-groups.md](contracts/product-answer-groups.md)

## Project Structure

```text
src/modules/assistant/services/card-groups.ts                 (new)
src/modules/assistant/tests/card-groups.spec.ts               (new)
src/modules/assistant/services/assistant-orchestrator.service.ts
src/modules/assistant/dto/product-answer.response.dto.ts
test/integration/suggestion-answer-cache.test.ts
test-client/index.html
docs/knowledge/decisions.md                                    (ADR-040)
```
