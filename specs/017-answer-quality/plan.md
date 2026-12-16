# Implementation Plan: Качество ответов ассистента

**Branch**: `017-answer-quality` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

1. `guest-request.ts` читает из текста гостя жалобу, диету, сортировку, детское меню и вопрос о ресторанах. Модель здесь только дополняет.
2. `violatesDiet` использует словарь и разбор сетов из спецификации 013.
3. `CatalogService` фильтрует по диете и сортирует, `HybridRetrieverService` при сортировке отдаёт меню без поиска.
4. `diet-policy.ts` формирует тексты, как `allergy-policy.ts` при аллергии.
5. `SiteKnowledgeSearchService.restaurantPassages` добавляет страницу ресторанов к найденным фрагментам.
6. Промпты: калорийность, прямой ответ на вопрос, запрет сумм и внутренних слов. Запрет дублирует `ResponseValidatorService`.

Миграций и импорта нет. Модель задаёт `LLM_MODEL` на сервере.
