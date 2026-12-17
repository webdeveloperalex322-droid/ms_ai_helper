# Implementation Plan: Ответы без следов нейросети

**Branch**: `022-humane-answers` | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)

1. Константа `ANSWER_STYLE` в `src/common/llm/llm-prompts.ts`: выжимка жёстких запретов и признаков A–C из `.claude/skills/humanizer-ru`, применимых к ответу в 1–3 предложения (тире, жирный, абзацы не нужны — ответ без markdown).
2. Блок добавляется в `buildRerankMessages` и `buildKnowledgeAnswerMessages` перед `COMPACT_JSON`.
3. Тест: блок есть в обоих промптах, формат ответа не изменился.
4. Сверка: 24 вопроса через `POST /v1/assistant/product-answer` до и после, без запасного шлюза; маркеры считает `scan.py` скилла.

Миграций нет.
