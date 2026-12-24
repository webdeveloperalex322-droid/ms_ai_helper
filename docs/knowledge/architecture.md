# Architecture — Request Pipeline

NestJS modular monolith. `AppModule` wires global `ConfigModule`, `DatabaseModule`, `LlmModule`, plus feature modules under `src/modules/`. Every product answer flows through **one orchestrator**.

## Entry point

`POST /v1/assistant/product-answer` → `AssistantController` → `AssistantOrchestratorService.handle()`
[assistant-orchestrator.service.ts](../../src/modules/assistant/services/assistant-orchestrator.service.ts)

Request body fields: `rn`, `br`, `target`, `user_message`, `suggestion_id` (+ optional `session_id`, `screen_context`, `channel`).
DTO: [product-answer.request.dto.ts](../../src/modules/assistant/dto/product-answer.request.dto.ts) — **trust the DTO, not the README** (README shows a stale `city_id`).

## Suggestion set (a separate, shorter pipeline)

`GET /v1/assistant/suggestions?rn&br&target&screen_context&session_id` → `SuggestionsController` → `SuggestionService.getActiveSuggestions()`
[suggestion.service.ts](../../src/modules/suggestions/services/suggestion.service.ts)

One query for the network's suggestions, then: hard filters (enabled, target, screen context, active window, `allowed_br`) → eligibility (city products for product suggestions, indexed knowledge base for `info_question` ones) → 30-day shown/clicked statistics → deterministic weighted draw of 6, seeded from `session_id`. Elements carry `kind` (`product` | `service`), so the client knows which will answer with cards and which with text. Every failure path degrades (empty statistics, tolerant product check) and the endpoint answers `200` with a possibly empty list. See ADR-013, ADR-014, ADR-015.

Choosing a service suggestion enters the pipeline below with `intent: info_question`, i.e. step 2b.

## The 7 steps (`handle()`)

1. **Intent** — resolve from `suggestion_id` (preset loaded from DB via `loadSuggestion()`, gated on `enabled` + `target` + `allowed_br` + active period) **OR** parse `user_message` via `IntentSlotParserService`. No message and no suggestion → `forUnsupportedIntent()` fallback. `intent === 'unsupported'` → same fallback.
   - orchestrator `assistant-orchestrator.service.ts:66-118`
   - parser [intent-slot-parser.service.ts](../../src/modules/assistant/services/intent-slot-parser.service.ts)

   - **Suggestion answer cache** (ADR-029): a suggestion without `user_message` is answered from `suggestion_answer_cache` when the data fingerprint matches, skipping steps 2–4. [suggestion-answer-cache.service.ts](../../src/modules/assistant/services/suggestion-answer-cache.service.ts)
   - `intent === 'info_question'` (delivery, payment, bonuses, promotions, restaurants, company, legal) → **service branch**, no shortlist: `InfoAnswerService.answer()` ([info-answer.service.ts](../../src/modules/assistant/services/info-answer.service.ts)) runs `SiteKnowledgeSearchService` (pgvector + tsvector over `site_page_chunks` of the city, top-6) → `LLMProvider.answerFromKnowledge()` raced against `LLM_TIMEOUT_MS` → reply with `cards: []` and `actions: [{ type: 'open_url', url, title }]` for the source page. `empty` (no knowledge for the city) → `forUnsupportedIntent()` / preset fallback; `timeout` → `forInfoTimeout(best)` (excerpt of the best passage); `not_found` → model text or `forInfoNotFound()`. Logged as `validation_status = info_answer | info_not_found | info_empty | info_timeout`, sources in `ai_logs.llm_response`. Knowledge is loaded by `pnpm site:crawl` + `pnpm site:import` (see [modules.md](modules.md) → `site-knowledge/`).

2. **Shortlist** — `ShortlistBuilderService.build()` → `HybridRetrieverService.retrieve()`:
   embed query → **parallel** vector search (pgvector `<=>` cosine) + keyword search (each `.catch(() => [])`) → merge/dedupe by `product_id` → hydrate from catalog → score → sort → top ~30.
   Empty candidate map → fallback to all city products (`catalogService.findByCity`, score 0.5).
   Empty shortlist → `forSuggestionEmpty()` / `forEmptyResult()` fallback.
   - **Suggestion groups** (ADR-038): a suggestion with `payload.category_groups` (`label`, `category`, `name_words`) → `HybridRetrieverService.retrieveGroups()` searches once, then takes every dish of each group from the catalogue (`CatalogFilters.nameWords`: a word of the name starts with a stem); `interleaveGroups` takes the groups in turn up to 30, so one big group cannot crowd out the rest. Candidates carry `group` (shown to the model as `group=`), `user_request` is the suggestion title, and `ensureGroupVariety` makes the cards span two groups. [category-groups.ts](../../src/modules/assistant/services/category-groups.ts)
   - [hybrid-retriever.service.ts](../../src/modules/rag/services/hybrid-retriever.service.ts), [vector-search.service.ts](../../src/modules/rag/services/vector-search.service.ts), [keyword-search.service.ts](../../src/modules/rag/services/keyword-search.service.ts)
   - **Scoring** ([hybrid-retriever.service.ts:111-144](../../src/modules/rag/services/hybrid-retriever.service.ts#L111)):
     `score = semanticScore*0.35 + keywordScore*0.2 + slotMatch*0.25 + 0.1` (availability), capped at 1.
     `slotMatch`: category match +20; each preferred-ingredient match +15 (cap 40); non-spicy when `spicy=false` +10.

   - **Nutrition question** (ADR-033): calories / macros / weight / composition of a dish (`isNutritionQuestion`, not for `calories_max` / `sort=calories` picking or allergy) → `NutritionReferenceService.lookup()` for the first 5 candidates (named dishes first), figures attached as `candidate.nutrition`; after validation `checkNutritionNumbers` (stranger number → `nutritionTemplate`, `validation_status = nutrition_guard`), then `withNutritionNotice` adds «по карточке товара» (catalogue figures only, ADR-037) and an `open_url` to the PDF; on LLM timeout the template replaces the fallback text. Logged in `ai_logs.llm_response.nutrition`. [nutrition-question.ts](../../src/modules/assistant/services/nutrition-question.ts)

3. **LLM rerank** — `LLMProvider.rerankAndAnswer()` wrapped in `Promise.race` against `LLM_TIMEOUT_MS` (default 6000). `max_cards` = `MAX_CARDS_IN_RESPONSE` (default 5). Timeout/error → `forLLMTimeout(shortlist)` fallback.
   - `assistant-orchestrator.service.ts:148-179`

4. **Validate** — `ResponseValidatorService.validate()` sanitizes LLM output: enforces shortlist membership, max cards, banned phrases. All-invalid (`sanitized.selected.length === 0`) → `forInvalidResponse()` fallback.
   - [response-validator.service.ts](../../src/modules/assistant/services/response-validator.service.ts)

5. **Hydrate cards** — `buildCards()` re-queries `city_products ⋈ products` by `id`/`rn`/`br`/`target` for authoritative name/price/currency/image. Rows not found are dropped.
   - `assistant-orchestrator.service.ts:281-328`

6. **Log** — `logRequest()` writes an `ai_logs` row on **every** path, with the reply text, the normalized question and `cache_hit` (best-effort, wrapped in try/catch, never throws to caller).
   - `assistant-orchestrator.service.ts:342-373`

7. **Respond** — success returns `reply_text` + `cards` + `actions` + `quick_replies`; every failure branch returns a `FallbackService` response, **not an HTTP error**. The endpoint is designed to always answer.
   - [fallback.service.ts](../../src/modules/assistant/services/fallback.service.ts) — `forUnsupportedIntent` / `forEmptyResult` / `forSuggestionEmpty` / `forLLMTimeout` / `forInvalidResponse`

## Two LLM abstractions (do not conflate)

- **`LlmClient`** — low-level transport. Only impl `AitunnelOpenAIClientService` (OpenAI SDK pointed at AITunnel). chatCompletion / stream / embeddings / balance. Registered globally in `LlmModule`.
  [llm-client.interface.ts](../../src/common/llm/llm-client.interface.ts)
- **`LLMProvider`** — high-level domain ops `parseIntent` / `rerankAndAnswer`. Impls `MockLLMProvider` + `OpenAILLMProvider`. Bound at runtime in `AssistantModule` by `LLM_PROVIDER` env.
  [llm.provider.interface.ts](../../src/modules/assistant/providers/llm.provider.interface.ts)

Embeddings mirror this: `EmbeddingProvider` swaps mock/openai via `EMBEDDING_PROVIDER`.
[embedding.provider.interface.ts](../../src/modules/rag/providers/embedding.provider.interface.ts)

See [decisions.md](decisions.md) for _why_ it's split this way.
