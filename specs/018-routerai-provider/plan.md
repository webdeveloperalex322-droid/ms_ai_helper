# Implementation Plan: RouterAI как второй шлюз к моделям

**Branch**: `018-routerai-provider` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)

1. `configuration.ts`: `LLM_GATEWAY`, `ROUTERAI_API_KEY`, `ROUTERAI_BASE_URL`, проверка ключа выбранного шлюза.
2. `RouteraiClientService` наследует клиент AITunnel: меняются ключ, адрес, имя модели и запрос баланса.
3. `createLlmClient` выбирает клиента для `LlmModule` и скриптов.

Миграций нет. Имя модели в индексе эмбеддингов не меняется, переиндексация не нужна.
