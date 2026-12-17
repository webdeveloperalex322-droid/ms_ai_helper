# Implementation Plan: Оформление ответов по итогам прогона muse-ember-1.1

**Branch**: `021-answer-polish` | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)

1. `answer-polish.ts` в `modules/assistant/services`: `shortComposition`, `polishReasons`, `polishText`, `polishQuickReplies` — чистые функции.
2. `ResponseValidatorService.validate` применяет их к ответу о блюдах (состав берёт из уже загруженного товара), `sanitizeFreeText` — `polishText`.
3. `withAllergyNotice` и `withDietNotice` получают состав карточек и пишут его вместо общей фразы.
4. Промпты: пояснения, тон, род, «₽», быстрые ответы, часы работы, стоимость доставки. Кандидаты передаются с ценой в «₽».
5. `forUnsupportedIntent`: новый текст.
6. `scripts/dialogs-run.ts` + `pnpm dialogs:run`.

Миграций нет.
