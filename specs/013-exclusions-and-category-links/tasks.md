# Tasks: Надёжные исключения и полные категории товаров

## US1 — Исключения
- [x] T001 Тесты словаря и составных товаров: `src/modules/catalog/tests/ingredient-exclusions.spec.ts` (FR-001–FR-006)
- [x] T002 Реализация `src/modules/catalog/ingredient-exclusions.ts`
- [x] T003 Подключить в `CatalogService.findByCity` (FR-004, FR-005)
- [x] T004 Подключить в `ResponseValidatorService`, с тестом (FR-007)

## US2 — Категории
- [x] T005 Схема `city-product-categories.ts` и сгенерированная миграция (FR-008)
- [x] T006 Тесты и сохранение связей в `ProductImportService` (FR-008, FR-009)
- [x] T007 `categorySlugs` в резолвере, исключение агрегатов (FR-010, FR-012)
- [x] T008 Условие по связям в `CatalogService` (FR-010)
- [x] T009 Товары категории всегда в отборе `HybridRetrieverService`, с тестом (FR-011)

## US3 — Подсказки
- [x] T010 `categorySlugs` в `SuggestionEligibilityService` (FR-010)

## Завершение
- [x] T011 Полный прогон тестов и сборка (SC-004)
- [x] T012 Локальный импорт Тюмени и сверка с поставщиком (SC-001–SC-003)
- [x] T013 ADR в `docs/knowledge/decisions.md`
