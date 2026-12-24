# Decisions (ADR log)

The _why_ behind non-obvious choices. Add an entry when you make a decision that a future reader (human or Claude) would otherwise have to reverse-engineer from code. Newest at top.

Format: **Decision** — Context / Why — Consequences.

---

## ADR-015: Знания сайта — отдельные таблицы и свой индексатор, а не расширение product_chunks

**Decision:** Страницы сайта живут в `site_pages` → `site_page_chunks` → `site_page_embeddings` (vector 1536), с собственным `SitePageIndexerService` (пачки по 32 через `EmbeddingProvider.embedBatch`, один повтор на ретраибельной ошибке) и `SiteKnowledgeSearchService`. `EmbeddingService`/`RagBulkIndexerService` товарного RAG не обобщались. Общий `customType vector` вынесен в `schema/vector.ts`.
**Why:** `product_chunks.product_id` — NOT NULL FK на `products`, а товарный поиск везде JOIN-ит `city_products` по доступности — добавить туда «чанки без товара» значит ослабить инварианты рабочего пути ради десятков строк. Объём знаний (10–30 страниц, ~100 чанков на город) не оправдывает машинерию bulk-индексатора. Правило «уже проиндексировано» то же, что в ADR-010: hash + model + все чанки `ready`.
**Where:** [site-pages.ts](../../src/database/schema/site-pages.ts), [site-page-import.service.ts](../../src/modules/site-knowledge/services/site-page-import.service.ts), [site-knowledge-search.service.ts](../../src/modules/site-knowledge/services/site-knowledge-search.service.ts). Спека [011-site-info-knowledge](../../specs/011-site-info-knowledge/spec.md).
**Consequences:** Смена `EMBEDDING_MODEL` требует переимпорта снимков (`site:import` сам переиндексирует — модель не совпала). Веса слияния 0.7/0.3 и top-6 — константы модуля, подбираются по набору вопросов из quickstart. `InfoAnswerService` живёт в `assistant/` (нужны `LLMProvider`, валидатор, fallback), `SiteKnowledgeModule` экспортирует только поиск — цикла модулей нет. Для сервисных ответов валидатор применяет только `sanitizeFreeText` (медицинские гарантии + обрезка): `BANNED_TOPICS` намеренно перечисляет именно темы доставки/оплаты/бонусов и к таким ответам неприменим.

## ADR-014: Информационные страницы сайта собираются рендером в браузере офлайн, снимок хранится в репозитории

**Decision:** Краулер `pnpm site:crawl` рендерит страницы города в headless Chromium (`puppeteer-core` + системный Edge/Chrome, без загрузки собственного браузера) и пишет снимок `data/site-pages/<city>.json`; `pnpm site:import` загружает снимок в БД без обращения к сайту. Браузер нужен только на машине оператора.
**Why:** Сайт `*.sushi-master.ru` — клиентский Next.js: в серверном HTML только `<title>` и мета, текст рисуется скриптами (обследование 2026-10-01/02, [research.md](../../specs/011-site-info-knowledge/research.md)). Контент размазан по трём источникам (бренд-чанки JS с `\uXXXX`-текстом, словари `/locales/ru/*.json`, venus `/v1/init|restaurants|deliveryZones`), а акции и юридические документы REST-ом не достаются — вероятно Firestore. Браузер видит то же, что пользователь, и не зависит от внутренностей сайта. Сайт отвечает 25–170 с на страницу, тела chunked-ответов обрываются — поэтому таймаут страницы 180 с, `protocolTimeout` 600 с, навигационный таймаут не считается ошибкой (DOM уже заполнен), «Execution context was destroyed» → повтор. На проде нет браузера и `src/`, зато есть практика одноразового контейнера для `rag:index-all` — импорт снимка идёт тем же путём, а сам снимок приезжает с `git pull` и ревьюится глазами.
**Where:** [headless-browser.fetcher.ts](../../src/modules/site-knowledge/crawler/headless-browser.fetcher.ts), [html-text-extractor.ts](../../src/modules/site-knowledge/crawler/html-text-extractor.ts), [site-crawler.service.ts](../../src/modules/site-knowledge/crawler/site-crawler.service.ts), [scripts/site-crawl.ts](../../scripts/site-crawl.ts), [scripts/site-import.ts](../../scripts/site-import.ts).
**Consequences:** Обновление знаний — ручной перезапуск сбора и коммит снимка (акции меняются часто; расписание — отдельная работа). Экстрактор держится на вёрстке сайта (`main`, удаление `header/footer/nav/.breadcrumb/.we-use-cookies/.switcher`, промоция `.title` → `###`): редизайн ломает качество текста, а не сборку — фикстуры в `tests/fixtures/` зафиксировали текущую вёрстку, порог 200 символов ловит пустые страницы. `puppeteer-core` и `cheerio` — обычные зависимости (попадают в прод-образ, но приложением не загружаются; Chromium не скачивается).

## ADR-013: Client rate limits key on consumer _and_ address; trustProxy is a hop count

**Decision:** `ConsumerThrottlerGuard` keys the `client` contour by `consumer:<label>|ip:<req.ip>`, the `internal` contour by `consumer:<label>` alone, and never reads `req.ips[0]`. The Fastify adapter uses `trustProxy: 1`, and nginx sets `X-Forwarded-For $remote_addr` (overwrite, not `$proxy_add_x_forwarded_for`).
**Why:** The client key ships inside the browser widget, so it is public and every visitor presents the same label. Keyed by label alone, `THROTTLE_COSTLY_LIMIT=10` meant 10 requests per minute for the whole site — one visitor with DevTools could hand everyone else a 429, and honest growth would hit the same wall. The label stays in the key, so the original guarantee still holds: two integrators behind one office NAT cannot eat each other's quota. Internal keys stay label-only because one operator may legitimately call from a changing address (CI runner, cron host).
`req.ips[0]` is the _leftmost_ X-Forwarded-For entry — written by the caller — so keying on it let an attacker mint a fresh counter per request; `trustProxy: true` had the same effect on `req.ip`. A hop count of 1 trusts only our nginx, and the nginx-side overwrite drops any forged prefix at the edge, so the two changes are independent layers.
**Where:** [consumer-throttler.guard.ts](../../src/common/throttling/consumer-throttler.guard.ts), [main.ts](../../src/main.ts), `docker/nginx/templates/http.conf`, `scripts/enable-ssl.sh`.
**Consequences:** Client counters now multiply by visitor, so `THROTTLE_COSTLY_LIMIT` is a _per-visitor_ budget — re-tune it as a per-person number, not a site total. The throttler store is still in-memory, so a second app replica would keep its own counters; scaling out needs a Redis storage adapter. `TRUST_PROXY=true` without a real proxy in front is now a hole, not merely a wrong reading — and the flag can finally be switched off at all: it used `z.coerce.boolean()`, i.e. `Boolean(value)`, so the _string_ `"false"` parsed as true. Both env booleans now go through `booleanFromEnv` in [configuration.ts](../../src/config/configuration.ts), which accepts true/false, 1/0, yes/no, on/off and refuses to boot on anything else.

## ADR-012: Import is an internal contour; Swagger and the AdminJS session are not public surface

**Decision:** `ImportController` carries a class-level `@InternalRoute()` and lives at `internal/import`. Swagger is mounted only when `NODE_ENV !== 'production'`. AdminJS registers its session with `saveUninitialized: false`.
**Why:** All three were public by accident rather than by choice. The import controller had no scope decorator, so it fell into the default `client` contour — reachable with the widget's public key, meaning any site visitor could trigger a full catalogue rewrite and drive traffic at the venus API. Swagger and AdminJS are both registered straight onto the raw Fastify instance, so neither passes through `AccessKeyGuard`: Swagger published the whole API map including the internal contour, and `@fastify/session` (default `saveUninitialized: true`) minted and stored a session for _every_ anonymous request to any route — answering `/v1/health` with `set-cookie: adminjs=…` and growing the in-memory store without bound until the process restarted.
The decorator goes on the class, not on each of the five handlers, so a handler added later inherits the internal contour instead of silently landing in the client one.
**Where:** [import.controller.ts](../../src/modules/catalog-import/controllers/import.controller.ts), [main.ts](../../src/main.ts), [admin.module.ts](../../src/modules/admin/admin.module.ts). Covered by [import-access.spec.ts](../../src/modules/catalog-import/tests/import-access.spec.ts).
**Consequences:** Import paths moved from `/v1/v1/import/*` to `/v1/internal/import/*` and now require `x-internal-api-key`. `/v1/docs` is gone in production — read the API from the DTOs and controllers. Anything mounted on the raw Fastify instance stays outside the guard, so a new registration there must bring its own access control.

## ADR-011: Product attributes — JSONB on products + reference table

**Decision:** Store attribute values per-product as `attributes: jsonb` on `products` table; maintain `product_attributes` as a reference/dictionary table per rn.
**Why:** Venus API `/v1/attributes/PRODUCT` returns display-label badges (name + group), not typed key-value pairs. JSONB on `products` is flexible for RAG and avoids a join table. GIN index on `products.attributes` allows containment queries. Reference table (`product_attributes`) provides discoverability and admin visibility of all available attributes per rn.
**Consequences:** `AttributeImportService` imports the dictionary via `POST /v1/import/attributes`. `ProductNormalizerService` extracts `raw.attributes[]` into `{ id, name }[]` and stores on `products.attributes`. `SearchableTextBuilderService` appends `Атрибуты: <names>` to searchable text and includes `attributes` in chunk metadata. `HybridRetrieverService.computeScore()` adds `+10` per matching attribute name from `filters.attributeNames`.
**Where:** [product-attributes.ts](../../src/database/schema/product-attributes.ts), [attribute-import.service.ts](../../src/modules/catalog-import/services/attribute-import.service.ts), [searchable-text-builder.service.ts](../../src/modules/rag/services/searchable-text-builder.service.ts)

## ADR-010: Categories are global per (rn, target); deduped by slug across cities

**Decision:** `CategoryImportService` iterates all active city slugs but writes only one `categories` row per `(rn, target, slug)`, regardless of how many cities return the same category.
**Why:** The venus API returns the same category catalog for every city slug — storing per-city would create duplicate rows with identical slugs. The unique constraint `categories_rn_target_slug_uniq` enforces this at DB level.
**Consequences:** The `br` column is set to the first city's `br` that returned the category (arbitrary). Soft-retire (`isActive=false`) when a slug disappears — never hard-delete. Skip deactivation when the entire fetch returns 0 categories (safety guard against accidental wipe).
**Where:** [category-import.service.ts](../../src/modules/catalog-import/services/category-import.service.ts), [categories.ts](../../src/database/schema/categories.ts)

## ADR-009: `ProductNormalizerService` extracted for venus API field mapping

**Decision:** All venus API → DB field mapping lives in `ProductNormalizerService.normalize()`, separate from `ProductImportService`.
**Why:** Venus API response shape is nested: localization arrays, classifiers array, `additionalProperties.nutritional`. Centralising mapping makes it unit-testable and decouples field resolution from import orchestration. Key gotcha: `raw.id` carries a target suffix (e.g. `<guid>-WEB`) that breaks the `uuid` column — use `raw.productId ?? raw.id` for `externalProductId`.
**Consequences:** `categoryName` resolved from `classifiers[]` matching `mainCategotyId` (note: API typo preserved). `name` / `description` prefer the `ru` localization entry, fall back to top-level field. All nutritional data (`weight`, `calories`, `protein`, `fat`, `carbs`) stored as `text` (not numeric).
**Where:** [product-normalizer.service.ts](../../src/modules/catalog-import/services/product-normalizer.service.ts), spec [004-fix-import-field-mapping](../../specs/004-fix-import-field-mapping/)

## ADR-001: Two separate LLM abstractions

**Decision:** Keep `LlmClient` (transport) and `LLMProvider` (domain) as distinct layers; do not merge.
**Why:** `LlmClient` ([common/llm/llm-client.interface.ts](../../src/common/llm/llm-client.interface.ts)) is a thin wrapper over the OpenAI SDK — chatCompletion/stream/embeddings/balance, maps SDK errors to `LlmClientError`. `LLMProvider` ([modules/assistant/providers/llm.provider.interface.ts](../../src/modules/assistant/providers/llm.provider.interface.ts)) speaks domain: `parseIntent` / `rerankAndAnswer`, owns prompt building + response parsing. Splitting keeps transport swappable (any OpenAI-compatible endpoint) independent of domain prompt logic, and lets tests mock at either layer.
**Consequences:** Two mock/openai switches (`LLM_PROVIDER` for domain, and the single transport impl). Don't call the SDK from domain code; go through `LlmClient`.

## ADR-002: AITunnel as the OpenAI base URL

**Decision:** `OPENAI_BASE_URL` defaults to `https://api.aitunnel.ru/v1/`; AITunnel is the default `LLM_GATEWAY`. The second gateway, RouterAI, is described in ADR-024.
**Why:** AITunnel is an OpenAI-compatible proxy (access/billing/region). Uses the standard OpenAI SDK, just repointed.
**Consequences:** `OPENAI_API_KEY` is the AITunnel key. Model ids come from AITunnel's catalog (`LLM_MODEL` default `gpt-4o-mini`, `EMBEDDING_MODEL` default `text-embedding-3-small`).

## ADR-003: Products keyed by (rn, br, target)

**Decision:** Thread `rn` (retail network), `br` (branch/city), `target` (`WEB`|`APP`|...) through service signatures; `DEFAULT_RN` in config.
**Why:** Same product differs by network, city, and client surface — availability, price, validity are per `city_products` row, not per `products` row. Card hydration always re-queries `city_products ⋈ products` for authoritative price/name/image.
**Consequences:** Nearly every catalog/retrieval/validation call carries the triple. Missing any → wrong or empty results. See [glossary.md](glossary.md).

## ADR-004: Hybrid retrieval — parallel vector + keyword, weighted score

**Decision:** Run pgvector cosine search and keyword search **in parallel**, merge/dedupe by `product_id`, score
`semantic*0.35 + keyword*0.2 + slotMatch*0.25 + 0.1`, cap 1. Shortlist ~30.
**Why:** Semantic catches paraphrase/intent; keyword catches exact names/rare tokens embeddings miss. Slot bonuses (category +20, ingredient +15 cap 40, non-spicy +10) inject structured intent. `+0.1` because everything is pre-filtered to available. Each search `.catch(() => [])` so one failing engine degrades gracefully.
**Where:** [hybrid-retriever.service.ts:111-144](../../src/modules/rag/services/hybrid-retriever.service.ts#L111).
**Consequences:** Weights are hand-tuned magic numbers — change deliberately. Empty candidate map → fallback to all city products (score 0.5).

## ADR-005: Always answer — never HTTP-error the pipeline

**Decision:** Every failure branch in the orchestrator returns a `FallbackService` response, not an exception to the client.
**Why:** Product UX requires the assistant to always say _something_ useful (clarify, generic list, or apology), even on LLM timeout, empty retrieval, invalid LLM output, or unexpected error.
**Where:** `assistant-orchestrator.service.ts` — `forUnsupportedIntent` / `forEmptyResult` / `forSuggestionEmpty` / `forLLMTimeout` / `forInvalidResponse`. Logging is best-effort (try/catch, never throws).
**Consequences:** Don't add throwing paths to `handle()`. Diagnose failures via `ai_logs.validation_status` + `fallback_used`, not HTTP 5xx.

## ADR-006: Mock-by-default providers for local dev

**Decision:** `LLM_PROVIDER`, `EMBEDDING_PROVIDER`, `CATALOG_API_MODE` all default to `mock`.
**Why:** Boot and run the whole app with **no API key** and no external venus dependency. Config validation only requires `OPENAI_API_KEY` when a provider is set to `openai` ([configuration.ts:49-56](../../src/config/configuration.ts#L49)).
**Consequences:** Mock embeddings are a deterministic hash ([mock-embedding.provider.ts](../../src/modules/rag/providers/mock-embedding.provider.ts)) — **no real semantics**. Vector search results are meaningless under mock; switch `EMBEDDING_PROVIDER=openai` for real retrieval quality.

## ADR-007: pgvector required; Windows native needs a compiled build

**Decision:** All Postgres access needs the pgvector extension. Docker path uses `pgvector/pgvector:pg16`.
**Why / native gotcha:** On this dev machine (native PostgreSQL 18, no docker), pgvector isn't bundled — compiled v0.8.3 from source (v0.8.0 fails on PG18: `vacuum_delay_point(bool)` signature change). See `../../.claude/memory/local-run-without-docker.md`.
**Consequences:** Don't use vanilla Postgres. `product_embeddings.embedding` is `vector(1536)`; changing embedding model dimensions requires a schema/migration change.

## ADR-008: Spec-kit driven workflow

**Decision:** Features go through GitHub Spec-Kit (`/speckit-specify → clarify → plan → tasks → analyze → implement`); artifacts in `specs/<NNN-short-name>/`, principles in `.specify/memory/constitution.md`.
**Why:** Spec-first keeps design decisions reviewable before code.
**Consequences:** For any non-trivial change, create/extend a spec under `specs/` rather than coding straight away. Trivial docs/lookups may skip.

## ADR-009: Массовая индексация RAG — свой скрипт, логика в `src/`

**Decision:** Массовый индексатор живёт в `RagBulkIndexerService` ([bulk-indexer.service.ts](../../src/modules/rag/services/bulk-indexer.service.ts)) внутри модуля RAG; `scripts/rag-index-all.ts` — тонкая CLI-обёртка (argv, сборка сервисов, печать, коды возврата). Разбор аргументов — чистые функции в [bulk-index-options.ts](../../src/modules/rag/bulk-index-options.ts).
**Why:** `vitest.config.ts` включает только `src/**/*.spec.ts` и `test/**/*.test.ts` — код в `scripts/` вне тестов. Вынос сути в `src/` делает обход, ретраи и правило пропуска покрываемыми и оставляет возможность дёрнуть индексатор из админ-эндпоинта. Спека: [009-rag-bulk-index](../../specs/009-rag-bulk-index/spec.md).
**Consequences:** В `scripts/rag-index-all.ts` не добавлять бизнес-логику. Скрипт работает вне Nest-контейнера (tsx не эмитит метаданные декораторов), сервисы собираются руками, как в `seeds/` и `rag-index-product.ts`.

## ADR-010: Правило «уже проиндексировано» — хэш + модель + статус

**Decision:** Позиция пропускается только если `product_embeddings.content_hash` равен MD5 текущего searchable-text, `product_embeddings.model_name` равен `provider.modelName()`, и `product_chunks.embedding_status = 'ready'`. Флаг `--force` отключает правило.
**Why:** Одного `product_chunks.content_hash` мало: `upsertChunk` при совпавшем хэше возвращает существующий чанк, **не трогая** `embedding_status`, поэтому чанк с актуальным текстом может быть `failed` или вовсе без вектора. Сверка `model_name` нужна, потому что векторы разных моделей несравнимы — при смене `EMBEDDING_MODEL` каталог обязан переиндексироваться целиком.
**Where:** `RagBulkIndexerService.isUpToDate`.
**Consequences:** Холостой повторный прогон не делает ни одного обращения к поставщику векторов (проверено: 20 879 позиций → 0 обработано, 20 879 пропущено).

## ADR-011: Пакетные эмбеддинги и дедупликация ключа чанка

**Decision:** Векторы запрашиваются пачками через `EmbeddingProvider.embedBatch` (новый `EmbeddingService.buildForChunks`, по умолчанию 32 текста, до 3 пачек одновременно). Ошибка провайдера на пачке → повтор с backoff `1s → 2s → 4s` (только для сетевых/5xx/429), после исчерпания попыток пачка разбирается по одной позиции. Неретраибельная ошибка (401 и подобные) валит пачку сразу. Кандидаты дедуплицируются по `(product_id, br, target)` в пределах прогона.
**Why:** 10 000 позиций — это ~313 HTTP-запросов вместо 10 000. Дедупликация нужна потому, что чанк ключуется тройкой `(product_id, br, target)` **без `rn`**, у `product_chunks` нет уникального ограничения, а `upsertChunk` работает по схеме select-then-insert — две строки каталога с разными `rn` и одинаковыми `br/target/product_id` в параллельных пачках дали бы дубль чанка.
**Consequences:** `EmbeddingService.buildForChunks` бросает исключение при отказе провайдера (чтобы вызывающий мог повторить) и возвращает `failed` для проблем уровня позиции (нет чанка, неверная размерность). Одиночный `buildForChunk` сохранил прежнее поведение — глушит ошибку и ставит `failed`.

## ADR-012: Категория из слота резолвится через справочник `categories`, фильтр — множественный

**Decision:** Название категории из слота интента (или payload пресета) не сравнивается с `products.category_id` напрямую. `CategoryResolverService` ([category-resolver.service.ts](../../src/modules/catalog/services/category-resolver.service.ts)) по (rn, target) читает `categories` и отдаёт для каждой совпавшей категории `category_id` справочника, `slug` и **отображаемое имя**. `CatalogFilters.categoryId: string` заменён на пару `categoryIds: string[]` + `categoryNames: string[]`; товар проходит фильтр, если совпал `products.category_id` **или** (без учёта регистра) `products.category_name`. Непопадание в справочник → фильтр по категории **не применяется** (а не пустая выдача). Список категорий для LLM берётся из того же справочника, исторические слаги `roll/set/drink/sauce/dessert/hot` раскрываются таблицей синонимов.
**Why:** При `CATALOG_API_MODE=real` в `products.category_id` лежит id категории поставщика (venus), а слот несёт канонический слаг — совпадений не бывает никогда, и любой вопрос с категорией на проде возвращал «Не нашёл подходящих товаров (из категории roll)» при полном каталоге. На сид-данных дефект невидим: там `category_id` равен слагу. Спека: [010-fix-category-filter](../../specs/010-fix-category-filter/spec.md).
**Where:** резолв вызывается в `ShortlistBuilderService.buildWithContext`, `SuggestionService.checkProductsExist` (иначе пресеты с категорией скрываются при наличии товаров) и `IntentSlotParserService.parse`; бонус скоринга в `HybridRetrieverService.computeScore` считает попадание и по id, и по имени.
**Форма данных на проде (проверено 2026-10-01, rn=A79C5050…):** `products.category_id` — это id **подкатегории** из `/v1/products`, а `categories.category_id` — id верхнего уровня из `/v1/init`, и они не совпадают. У «Роллы и суши» четыре разных id у товаров против одного в справочнике; у «Сеты» id совпал случайно. Единственная надёжная связка — `lower(products.category_name) = lower(categories.name)`: даёт 78 роллов, 85 сетов. Поэтому фильтр сопоставляет по имени, а id оставлен для сид/mock-каталогов, где имя может быть пустым.
**Consequences:** Справочник кэшируется в памяти на 5 минут — после импорта категорий изменения видны с задержкой до 5 минут. Сопоставление двухуровневое: точное/словоформенное, и только при пустом результате — подстрочное; добавление синонима это правка константы, а не логики. Любая ошибка чтения справочника = «категория не распознана», ассистент продолжает отвечать. Регрессия закреплена в [test/integration/category-filter.test.ts](../../test/integration/category-filter.test.ts) — на старой логике он падает.

## ADR-013: Набор подсказок отбирается взвешенной выборкой с seed от сессии

**Decision:** `GET /v1/assistant/suggestions` отдаёт не весь каталог, а набор из `MAX_SUGGESTIONS_ON_SCREEN` (по умолчанию **6**, было 8). Кандидаты проходят жёсткие фильтры (включённость, канал, контекст экрана, окно показа, города, пригодность), получают вес `base(sort_order) × ctrFactor × dayPartFactor × contextFactor` и отбираются взвешенной выборкой без повторов через mulberry32, засеянный строкой `session_id|rn|br|target|context` ([seeded-random.ts](../../src/common/random/seeded-random.ts), [suggestion-selector.service.ts](../../src/modules/suggestions/services/suggestion-selector.service.ts)). В контексте `catalog` 1–2 места держат сервисные подсказки, в `cart`/`checkout`/`empty` профильные подсказки занимают не менее `ceil(2/3 × limit)` мест; нехватка одного типа добирается другим.
**Why:** Каталог вырос с 21 до 49 подсказок — показывать всё значит не показывать ничего. Стабильность внутри визита и ротация между визитами нужны одновременно, а детерминированный seed даёт оба свойства без хранения выданного набора в БД и без лишней таблицы. Прежний код обрывал цикл по лимиту **до** сортировки по `sort_order`, то есть отдавал произвольный срез порядка выборки из Postgres.
**Where:** `SuggestionService.getActiveSuggestions` + `SuggestionSelectorService`; `session_id` — необязательный параметр запроса списка (без него набор валиден, но не стабилен).
**Consequences:** При переходе через границу части суток набор у той же сессии может измениться — стабильность гарантируется в пределах части суток. Проверка наличия товаров вынесена в `SuggestionEligibilityService` и выполняется пачками по 8 с кешем 60 с: при 49 подсказках последовательный `findByCity` на каждую не укладывался в бюджет 300 мс.

## ADR-014: Пригодность сервисной подсказки — по базе знаний города, не по товарам

**Decision:** Подсказка с `payload.intent = 'info_question'` показывается только если у города есть хотя бы один фрагмент `site_page_chunks` со `embedding_status = 'ready'` (`SiteKnowledgeSearchService.hasIndexedKnowledge`, кеш 5 минут, индекс `idx_site_page_chunks_rn_br_status`). Проверка наличия товаров к таким подсказкам не применяется вовсе.
**Why:** Прежняя проверка прогоняла подсказку через `catalogService.findByCity` с пустыми слотами — она проходила по любому товару города, и сервисная подсказка показывалась там, где база знаний не загружена, а ответом всегда был бы отказ. Запрос в `site_pages` тоже не годится: страница может быть собрана, но не проиндексирована, тогда векторный поиск пуст.
**Where:** `SuggestionEligibilityService` обращается к базе знаний через узкий порт `KNOWLEDGE_AVAILABILITY_PORT`, привязанный в `SuggestionsModule` к `SiteKnowledgeSearchService`.
**Consequences:** Сбой проверки трактуется как «базы знаний нет» (подсказка скрывается), в отличие от сбоя проверки товаров, который трактуется как «товары есть». Города без прогона `site:import` видят только товарные подсказки.

## ADR-015: Время суток влияет на вес через сценарий подсказки

**Decision:** Часть суток считает сервер (`DayPartService`, пояс из `SUGGESTIONS_TIMEZONE`, окна из `SUGGESTIONS_DAYPART_WINDOWS`, по умолчанию обед 11–16, вечер 17–23, ночь 23–5) и повышает вес подсказки, чей `payload.slots.scenario` сопоставлен текущей части суток (`lunch → lunch`; `dinner`/`evening`/`movie` → `evening`). Вне своей части суток — мягкое понижение, не исключение. Отдельного поля времени у подсказки нет.
**Why:** `active_from`/`active_to` — абсолютные `timestamp`, повторяющийся дневной интервал ими не выразить; добавлять поле ради трёх окон не требуется, потому что сценарий уже несёт тот же смысл. Жёсткая фильтрация по окну давала бы пустой набор ночью.
**Where:** `DayPartService` → `SuggestionSelectorService.dayPartFactor`.
**Consequences:** `active_from`/`active_to` сохраняют смысл разовых периодов показа (акция до даты). В `cities` нет часового пояса, поэтому пояс задаётся на сеть; при появлении поля у города он вытеснит настройку. Неизвестный пояс или сломанный JSON окон → предупреждение в лог и значения по умолчанию.

## ADR-016: Ингредиенты сопоставляются по подстроке, а не по равенству

**Decision:** `CatalogFilters.excludedIngredients` и `preferredIngredients` сопоставляются с `products.ingredients` (и, для исключений, с `products.allergens`) **по вхождению подстроки** без учёта регистра, а не по равенству элемента массива ([catalog.service.ts](../../src/modules/catalog/services/catalog.service.ts), `matchesAny`). Пресеты задают основы слов (`креветк`, `лосос`, `угор`, `тунц`), а не словарные формы.
**Why:** В боевом каталоге в `ingredients` лежит свободный текст: «Креветки в панировке», «краб-микс соус», «красная икра масаго», «Крем чиз». При сравнении на равенство подсказка «без рыбы» пропускала «Креветки панко 9шт» (ингредиент — «Креветки в панировке», не «креветка»), а «похож на Калифорнию» с предпочтением «краб» не находила ни одного товара, потому что в данных только «краб-микс соус» — выдача была пустой. Проверено на данных Тюмени 2026-10-02.
**Where:** `CatalogService.findByCity`; пресеты в [seeds/suggestions.seed.ts](../../seeds/suggestions.seed.ts) переведены на основы слов, «сливочный сыр» дополнен «крем чиз», «только растительное» — моллюсками.
**Consequences:** Сопоставление стало шире: `сыр` попадает и в «сырный соус», `рыб` — в «рыбный соус». Для исключений это желаемое поведение, для предпочтений — допустимое расширение. Регрессия закреплена в [catalog-ingredients.spec.ts](../../src/modules/catalog/tests/catalog-ingredients.spec.ts).

## ADR-017: Исключения — словарь понятий в коде, неизвестный состав считается нарушением

**Decision:** «Без рыбы», «без морепродуктов», «без креветки» и подобные исключения разворачиваются словарём в [ingredient-exclusions.ts](../../src/modules/catalog/ingredient-exclusions.ts): групповое слово охватывает все написания из меню (масаго, сяке, унаги, краб-микс). Основы сопоставляются с начала слова. Сеты проверяются по составу роллов, которые в них перечислены. Если состав товара или ролла неизвестен, товар не предлагается. Термины вне словаря работают по подстроке (ADR-016).
**Why:** На проде 2026-12-15 запрос «без рыбы и морепродуктов» вернул ролл с икрой масаго: в составе искалось буквально слово «рыба». Исключение часто означает аллергию, поэтому решение не отдано модели, а ошибка допускается только в сторону лишнего отсева.
**Where:** `CatalogService.findByCity` (подбор и пригодность подсказок), `ResponseValidatorService` (повторная проверка карточек).
**Consequences:** Унаги, том ям, мисо и устричный соус отсеиваются как содержащие рыбу или морепродукты, пока кухня не подтвердит обратное. Составы соусов спайси, лава, монако и цезарь в каталоге не раскрыты, их словарь не отсекает.

## ADR-018: Все категории товара хранятся по городам в `city_product_categories`

**Decision:** Импорт записывает каждую категорию, в которой поставщик вернул товар, отдельной строкой `(rn, br, target, product_id, category_slug)`. Связи города заменяются в транзакции после обхода категорий и только по успешно загруженным. При фильтре по категории `HybridRetrieverService` добавляет её товары, которых нет среди результатов поиска.
**Why:** `products.category_id` хранит одну категорию, поэтому десерты, детское меню, «Хиты», «Народный» и «От шефа» были пусты. Одних связей мало: поиск берёт 50 ближайших товаров всего меню, а фильтр применяется после, и маленькая категория терялась (из 11 супов доходил 1).
**Where:** `ProductImportService.replaceCategoryLinks`, `CategoryResolverService` (`categorySlugs`), `CatalogService.findByCity`.
**Consequences:** После миграции нужен импорт товаров, до него работает прежнее сопоставление по id и названию. Импорт по списку id связи не меняет.

## ADR-019: Текст ответа при аллергии формирует код, а не модель

**Decision:** Если гость упомянул аллергию или непереносимость, текст ответа, пояснения карточек и быстрые ответы заменяются фиксированными ([allergy-policy.ts](../../src/modules/assistant/services/allergy-policy.ts)): без обещаний и с просьбой уточнить состав у ресторана. Если аллерген не назван или его нет в словаре исключений (ADR-017), блюда не предлагаются. В обычных товарных ответах `ResponseValidatorService` удаляет предложения со словами «безопасный» в любой форме.
**Why:** 2026-12-16 на проде модель ответила «подобрали для вас безопасные роллы» вопреки запрету в промпте, а фильтр знал только пять точных фраз. Для аллергена вне словаря («орехи») проверка по подстроке пропустила бы «арахис» и «соус ореховый».
**Where:** `AssistantOrchestratorService` (шаг 2c и финальный ответ, включая ответ при таймауте модели), статус лога `allergy_unverifiable`.
**Consequences:** На аллергию к орехам, молоку, глютену и т. п. агент отправляет к ресторану, пока эти понятия не добавлены в словарь.

## ADR-020: Исключения из словаря извлекаются из текста гостя кодом

**Decision:** После разбора интента моделью [message-exclusions.ts](../../src/modules/assistant/services/message-exclusions.ts) сам читает фразы «без …», «не ем …», «аллергия на …» и дополняет `excluded_ingredients` понятиями словаря (ADR-017). Противоречащие предпочтения удаляются. Для аллергии сохраняются и названия вне словаря.
**Why:** 2026-12-16 на проде «Острый ролл без креветки» вернулся от модели с пустыми слотами, фильтр не включился, и агент показал «Хрустящую креветку» со словами «без креветок».
**Where:** `IntentSlotParserService.parse`.
**Consequences:** Обычные исключения вне словаря («без лука») по-прежнему зависят от модели. Код может исключить лишнее, но не может потерять рыбу и морепродукты в распознаваемых формулировках.

## ADR-021: При аллергии отсеиваются соусы с нераскрытым составом

**Decision:** Если запрос связан с аллергией (`allergy_risk`, его выставляет и код по тексту гостя), к исключениям рыбы и морепродуктов добавляются соусы цезарь, монако, спайси, лава и оливье (`UNDISCLOSED_SAUCES` в [ingredient-exclusions.ts](../../src/modules/catalog/ingredient-exclusions.ts)). На обычное «без рыбы» правило не действует.
**Why:** Каталог не раскрывает состав этих соусов, а в них возможны анчоусы или икра. Решение владельца продукта от 2026-12-16, временное: до ответа кухни.
**Where:** `CatalogService.findByCity`, `ResponseValidatorService`, `IntentSlotParserService`.
**Consequences:** Выбор при аллергии заметно меньше. После ответа кухни безопасные соусы удаляются из списка, а содержащие рыбу переносятся в `FISH` или `SEAFOOD`.

## ADR-022: Жалобы, диеты и сортировку по меню определяет код, а не модель

**Decision:** [guest-request.ts](../../src/modules/assistant/services/guest-request.ts) читает из текста гостя жалобу, беременность, вегетарианство, «самое дешёвое», «низкокалорийное» и детское меню. Блюда отбирает `CatalogService` по всему меню города, тексты для жалоб и беременности фиксированные. На вопросы об адресах и часах страница ресторанов передаётся модели всегда.
**Why:** Прогон 40 вопросов 2026-12-16 на `gpt-4o-mini` и `gpt-5.6-luna`: 8 из 12 плохих ответов не исправила и новая модель, потому что она не получала нужных данных. Поиск по смыслу не знает цен и не находит страницу, где только адреса и время.
**Where:** `IntentSlotParserService`, `HybridRetrieverService`, `InfoAnswerService`, [diet-policy.ts](../../src/modules/assistant/services/diet-policy.ts).
**Consequences:** Новые формулировки добавляются в регулярные выражения. При беременности исключается вся рыба: по составу не отличить сырую от приготовленной.

## ADR-023: Сравнение `gpt-6-luna` и `gpt-5.6-luna`

**Decision:** Для модели добавлена необязательная настройка `LLM_REASONING_EFFORT`. По замерам рекомендуется `gpt-5.6-luna` с `none`. Модель на сервере выбирает владелец продукта.
**Why:** 2026-12-16, 40 вопросов по очереди через AITunnel: у `gpt-5.6-luna` медиана ответа 5 с и ни одного отказа, у `gpt-6-luna` 8–10 с и отказы 429/503 сериями, из-за них 3 и 5 вопросов остались без нормального ответа. Качество ответов близкое.
**Where:** `AitunnelOpenAIClientService`, `.env.prod`.
**Consequences:** Перед сменой модели стоит повторить замер: отказы зависят от провайдера и времени. Запасного провайдера по-прежнему нет.

## ADR-024: RouterAI как второй шлюз, выбор через `LLM_GATEWAY`

**Decision:** `LLM_GATEWAY` (`aitunnel` по умолчанию, `routerai`) выбирает шлюз для чата и эмбеддингов. `RouteraiClientService` наследует клиент AITunnel и добавляет `openai/` к именам моделей без автора. Переключение при отказе описано в ADR-028.
**Why:** Нужен второй поставщик тех же моделей. Замер 2026-12-16: 5 вопросов полным пайплайном на локальном сервере, `LLM_REASONING_EFFORT=none`, таймаут поднят до 30 с. `gpt-5.6-luna`: медиана 6,3 с, разброс 4,9–7,1 с. `gpt-6-luna`: медиана 6,7 с, разброс 3,6–23,6 с, один разбор интента занял 19,6 с. Отказов не было. Через AITunnel в ADR-023 было 5 с и 8–10 с, но на 40 других вопросах, поэтому сравнение ориентировочное.
**Where:** [create-llm-client.ts](../../src/common/llm/create-llm-client.ts), [routerai-client.service.ts](../../src/common/llm/routerai-client.service.ts), спецификация `018-routerai-provider`.
**Consequences:** При смене шлюза `LLM_MODEL` и индекс эмбеддингов не меняются. Баланс RouterAI через API не описан, `getBalance` возвращает ошибку. Decisions API (Jev) не подключён: он классифицирует и не пишет текст.

## ADR-025: Недорогая быстрая модель: кандидат `meta/muse-ember-1.1`

**Decision:** По скорости и качеству лучший кандидат на замену Luna — `meta/muse-ember-1.1` через RouterAI с `LLM_REASONING_EFFORT=none`. Модель на сервере выбирает владелец продукта, до смены нужен прогон 40 вопросов.
**Why:** 2026-12-16, те же 5 вопросов, что в ADR-024. Медианы: `muse-ember-1.1` 4,0 и 4,1 с (два прогона, 3,6–7,7 с), `mistral-small-2603` 4,9 с, `deepseek-v4.1-flash-1214` 5,3 с, `claude-haiku-5.5` 5,5 с, `qwen4-35b-a3b` 9,3 с, `glm-5.3-flash` 27,8 с. `gemini-3.1-flash-lite` дважды из пяти не ответил за 30 с. `mistral-small` неверно назвал часы работы. `gemini-2.5-flash-lite` и `qwen3.8-flash-next` не ответили: отказ провайдера.
**Where:** `LLM_GATEWAY`, `LLM_MODEL`.
**Consequences:** RouterAI присылает ошибки провайдера с HTTP 200 и телом `error`, их распознаёт `AitunnelOpenAIClientService.throwOnErrorBody`. SDK такие ответы не повторяет.

## ADR-026: Ускорение ответа: меньше текста от модели и страховка от зависаний

**Decision:** Модель получает товары и фрагменты под номерами, а не UUID, и отвечает коротким JSON одной строкой. Вектор вопроса считается параллельно с разбором интента и используется в поиске товаров; при исключениях, диете и аллергии берётся прежний запрос из слотов. Разбор интента через 2,5 с (`LLM_INTENT_HEDGE_MS`) и вектор запроса через 1 с отправляются повторно, берётся первый ответ. Без вектора поиск идёт по словам.
**Why:** 2026-12-16: запросы к БД занимают 1–40 мс, почти всё время уходит на генерацию текста и ожидание шлюза. Один разбор интента завис на 19,6 с, один вектор на 5,8 с. На `meta/muse-ember-1.1` медиана пяти общих вопросов снизилась с 4,1 до 2,9 с, на 20 вопросах (17 с полным циклом) медиана 2,8 с, максимум 5,1 с.
**Where:** [llm-prompts.ts](../../src/common/llm/llm-prompts.ts), [hedged.ts](../../src/common/llm/hedged.ts), `OpenAIEmbeddingProvider.embed`, `ShortlistBuilderService`.
**Consequences:** Тексты и пояснения к карточкам короче. На каждый вопрос гостя тратится один вектор, даже если он не понадобится. Вектор «без рыбы» ближе всего к рыбе, поэтому исключения нельзя переводить на вектор вопроса. Разбор интента ждёт до двух `LLM_TIMEOUT_MS`: без него гость получает отказ, а не запасной ответ. 2026-12-16 замечен всплеск у провайдера `muse-ember-1.1`, вызовы по 6–13 с, один вопрос остался без ответа ещё при пределе 6 с.

## ADR-027: Острые блюда определяются по составу и названию

**Decision:** При `spicy: true` `CatalogService` оставляет блюда, у которых в названии или составе есть признаки остроты (спайси, халапеньо, бульон том ям, «острый»), без приправ и соусов. «Гохан для супа» не участвует в подборе самого дешёвого, лёгкого и диетического.
**Why:** В каталоге нет тегов, и просьба «острое» ничего не фильтровала: модель выдала за острый ролл «Мидии яки хот», где «хот» значит горячий. Самым дешёвым блюдом назывался рис к супу.
**Where:** [spiciness.ts](../../src/modules/catalog/spiciness.ts), `CatalogService.findByCity`.
**Consequences:** Соусы лава и сладкий чили острыми не считаются. На «без острого» действует более широкий список `mayBeSpicy`: ещё лава, чили и любой том ям. Просьбу читает код из слов гостя, сеты проверяются по составу роллов. В Тюмени 2026-12-16 остаётся 131 позиция из 209 и 6 сетов из 34: почти в каждом сете есть ролл «Лава».

## ADR-028: Запасной шлюз к моделям

**Decision:** Если заданы `LLM_FALLBACK_GATEWAY` и `LLM_FALLBACK_MODEL`, `createLlmClient` возвращает `FailoverLlmClient`. При ошибке основного шлюза запрос сразу уходит во второй, при молчании дольше `LLM_FAILOVER_AFTER_MS` (4 с) уходит и туда, берётся первый ответ. После двух сбоев подряд минуту запросы начинаются со второго шлюза. Вторая попытка разбора интента и вектора запроса (ADR-026) сразу идёт во второй шлюз.
**Why:** Все ответы зависели от одного поставщика, его баланса и модели, у которой 2026-12-16 был всплеск задержек. Проверено в тот же день на живых моделях: с неверным ключом RouterAI бот ответил на 4 вопроса из 4 за 4,8–9 с, с молчащим RouterAI первый ответ занял 7,7 с, следующий 4,7 с.
**Where:** [failover-llm-client.ts](../../src/common/llm/failover-llm-client.ts), [create-llm-client.ts](../../src/common/llm/create-llm-client.ts).
**Consequences:** Эмбеддинги на обоих шлюзах считает одна `EMBEDDING_MODEL`, иначе векторы несовместимы с индексом. Пакетные эмбеддинги переключаются только при ошибке. Переход виден в логах по строке `Primary gateway problem`. Нужен положительный баланс на обоих шлюзах.

## ADR-029: Кеш ответов на подсказки сверяется с отпечатком данных

**Decision:** Ответ на подсказку хранится в `suggestion_answer_cache` (одна строка на сеть, город, канал и подсказку) и выдаётся без вызова модели, пока совпадает отпечаток: хеш меню города или страниц сайта, правил администратора, payload подсказки, модели и текста инструкций. Срок хранения `SUGGESTION_ANSWER_CACHE_TTL_HOURS`, по умолчанию 24 часа, 0 выключает кеш. Цена и картинка берутся из каталога при каждой выдаче. Запасные ответы, «на сайте нет такой информации» и ответы об аллергии не сохраняются.
**Why:** Сброс по событиям ненадёжен: `site:import` и индексация идут отдельными процессами, AdminJS пишет в таблицы напрямую и не обновляет `updated_at`. Свободный текст не кешируется: доля повторов неизвестна, пока сервис не запущен.
**Where:** [suggestion-answer-cache.service.ts](../../src/modules/assistant/services/suggestion-answer-cache.service.ts), `AssistantOrchestratorService`, спецификация `020-suggestion-answer-cache`.
**Consequences:** Новый источник данных для ответа нужно добавить в отпечаток, иначе кеш не заметит его изменений. Правки кода проверки и оформления ответа в отпечаток не входят: после такой выкладки старые ответы живут до конца срока, при необходимости таблицу нужно очистить. Для решения о свободном тексте `ai_logs` хранит `normalized_message`, `reply_text` и `cache_hit`.

## ADR-030: Оформление ответа правится кодом, а не только промптом

**Decision:** `answer-polish.ts` после модели: пояснение карточки заменяется коротким составом, если оно пустое, общее, повторяет название или стоит на трёх карточках; приветствие в начале ответа удаляется; «RUB» после числа становится «₽»; из быстрых ответов убираются дубли, вопрос гостя, «ещё» и «дешевле» при сортировке по цене. При аллергии и беременности на карточках состав вместо одной фразы. Промпт просит то же, кандидаты передаются с ценой в «₽».
**Why:** Прогон 2026-12-16 на `muse-ember-1.1`: «Привет!», «69 RUB», «подобрал» и «подобрала» в соседних ответах, одинаковое пояснение на всех пяти карточках, «Показать ещё дешевле» после самого дешёвого блюда. Промпт снижает, но не исключает такие ответы.
**Where:** [answer-polish.ts](../../src/modules/assistant/services/answer-polish.ts), `ResponseValidatorService`, `withAllergyNotice`, `withDietNotice`, спецификация `021-answer-polish`.
**Consequences:** Стоимости доставки и минимальной суммы на сайте нет, они видны после ввода адреса: бот так и отвечает, реальные суммы нужны от бизнеса. Отказ на посторонний вопрос называет темы сервиса, а если у города нет базы знаний — только меню. Ответы целиком сохраняет `pnpm dialogs:run`; API пускает 10 вопросов в минуту с ключа, поэтому между вопросами пауза 6,5 с.

## ADR-031: Правила стиля humanizer-ru в промптах ответа гостю

**Decision:** Системные промпты подбора блюд и ответов о сервисе получают общий блок `ANSWER_STYLE`, короткую выжимку скилла `.claude/skills/humanizer-ru`: начинать с сути, без подводок, пафоса, «не просто X, а Y», итоговых формул и канцелярита, пояснения через запятую или двоеточие, тире только грамматическое. Второго вызова модели для правки текста нет.
**Why:** Скилл целиком (около 300 строк) написан под длинные тексты и стоил бы времени ответа. Вторая модель-редактор удвоила бы задержку и могла бы поменять факты. 2026-12-17 на 24 вопросах (Тюмень, `meta/muse-ember-1.1`, RouterAI) длинных тире стало 10 вместо 31, средняя длина 185 символов вместо 202, балл `scan.py` 91,5 вместо 86,8; время ответа то же (2,77 с), цифр, которых нет в меню и на сайте, нет ни до, ни после.
**Where:** [llm-prompts.ts](../../src/common/llm/llm-prompts.ts), спецификация `022-humane-answers`.
**Consequences:** Первая версия правила «не через тире» убрала и грамматическое тире («Филадельфия сяке это лосось»), поэтому в правиле есть пример с тире. `muse-ember-1.1` и до правки почти не писал штампов: эффект в основном в пунктуации и длине. Кеш подсказок сбросится сам: `PROMPT_VERSION` считается от текста промптов. Замер сделан до слияния с ADR-030 (`TONE`, `answer-polish.ts`), совместный эффект отдельно не мерили.

## ADR-032: Главная админки и история всех обновлений в `import_jobs`

**Decision:** Стартовая страница AdminJS — свой компонент `Dashboard` с handler `AdminDashboardService`: карточки данных (товары, позиции, города, категории, атрибуты, покрытие RAG, база знаний сайта, запросы за 24 ч), таблица по городам, свежесть по типам запусков, график за 14 дней и последние 50 записей `import_jobs`. `rag:index-all` и `site:import` теперь тоже пишут `import_jobs` (`rag_index`, `site_import`) через `runTrackedJob()`; `--dry-run` не пишет. Схема не менялась.
**Why:** Оператор не видел, загружены ли данные и прошла ли индексация: история была только у импорта каталога, а скрипты RAG и сайта следов не оставляли. Макет согласован 2026-12-21 (`docs/mockups/admin-dashboard.html`).
**Where:** [dashboard/](../../src/modules/admin/dashboard/), [dashboard.tsx](../../src/modules/admin/components/dashboard.tsx), [job-tracking.ts](../../src/modules/catalog-import/job-tracking.ts), спецификация `023-admin-dashboard`.
**Consequences:** Покрытие RAG считается как в `rag:index-all`: позиция с `main`-чанком `ready`; доля округляется вниз, чтобы 99,97 % не выглядели как 100 %. Время в `timestamp` хранится как UTC (так пишет drizzle), поэтому сырые запросы читают его `AT TIME ZONE 'UTC'`, иначе сдвиг на пояс сервера. Запрос покрытия сначала группирует готовые чанки: обычный LEFT JOIN Postgres выполнял ~20 тыс. случайных чтений `product_chunks`, на холодном диске минуты. Запуск в `running` дольше 6 ч показывается как «нет ответа» (процесс убит). Сбой записи в `import_jobs` не останавливает скрипт.

## ADR-033: Справочник КБЖУ и состава — отдельное хранилище, ответ через товарный путь

**Decision:** Калорийность, БЖУ, масса и состав для ответа о конкретном блюде берутся из PDF сети «Информация для потребителя СМ РФ 17.01.2024» (ссылка «Калорийность и состав» в подвале сайта). `pnpm nutrition:extract` разбирает PDF по координатам текста (pdfjs-dist) в снимок `data/nutrition/<дата>.json`, `pnpm nutrition:import` заменяет активный документ сети одной транзакцией (`nutrition_documents`, `nutrition_items`). Ответ идёт прежним путём shortlist → rerank → карточки: первые 5 кандидатов (названные гостем блюда первыми) получают блок `nutrition`, код дописывает дату документа или «по карточке товара» и ссылку `open_url` на PDF. Нет блюда в справочнике — цифры карточки с пометкой, нет нигде — «данных нет» и телефон.
**Why:** В карточках каталога КБЖУ есть не везде и без состава, а в PDF есть всё на 100 г, с массой нетто и вложенными составами. Отдельный RAG по PDF не нужен: таблица структурная, вопрос всегда про блюдо, которое уже нашёл shortlist. pdftotext терял кириллицу, PyMuPDF работал, но тянул бы Python в прод.
**Where:** [nutrition/](../../src/modules/nutrition/), [nutrition-question.ts](../../src/modules/assistant/services/nutrition-question.ts), `AssistantOrchestratorService`, спецификация `024-nutrition-reference`.
**Consequences:** Подбор «лёгкого» (`calories_max`, `sort=calories`) остаётся на каталоге (FR-013), аллергия справочник не трогает (FR-011). Число в ответе модели, которого нет в переданных цифрах и пересчёте на порцию, заменяет шаблон (`validation_status = nutrition_guard`). Названия сопоставляются нормализацией (СМ/РФ, «в сет», размеры, метки городов) и нечётко (перекрытие слов ≥ 0,75); по сети совпало 86 позиций из 290, остальные перечислены в отчёте импорта, пары правятся в `data/nutrition/aliases.json`. 22 состава PDF обрезал по краю ячейки: `composition_complete = false`, и модели запрещено утверждать отсутствие ингредиента. Ответы с цифрами справочника не кешируются. Новый документ виден сервису не позже чем через 60 с.

## ADR-034: Справочник КБЖУ загружается из админки сырым PDF на свой маршрут

**Decision:** «Настройки → Справочник КБЖУ» — ресурс AdminJS `nutrition_documents` (только просмотр) с действием «Импортировать» и своей страницей. Файл уходит телом `application/pdf` на `POST /admin/api/nutrition/import`, маршрут проверяет сессию AdminJS. `NutritionPdfImportService` разбирает PDF тем же кодом, что `nutrition:extract`, переносит алиасы действующего документа и заменяет справочник всегда (`force`), даже тем же файлом. Отказ без изменения данных: не PDF, больше 10 МБ, нет даты или она в будущем, нет таблицы, пропущено больше 5 % строк. Каждый запуск, и отказ тоже, пишется в `import_jobs` с подробным итогом в `stats`.
**Why:** Новый PDF сеть выпускает без разработчика. Действия AdminJS принимают файлы через `@fastify/multipart` с лимитом 1 МБ, а документ весит 1,7 МБ; сырое тело с своим `bodyLimit` проще. Разбор (~1 с локально, до 5 с на сервере) укладывается в 60 с прокси, поэтому без фоновой очереди.
**Where:** [nutrition-pdf-import.service.ts](../../src/modules/nutrition/services/nutrition-pdf-import.service.ts), [nutrition-import.route.ts](../../src/modules/admin/nutrition-import.route.ts), [nutrition-import.tsx](../../src/modules/admin/components/nutrition-import.tsx), спецификация `025-admin-nutrition-import`.
**Consequences:** `pdfjs-dist` теперь прод-зависимость (+~30 МБ в образе). Лимит 10 МБ равен `client_max_body_size` nginx: больше — менять оба. Блокировка одного импорта в памяти процесса: при нескольких репликах нужна блокировка в БД. `imported_at` ставит код, а не `defaultNow()`: Postgres писал бы локальное время в `timestamp` без пояса, и drizzle читал бы его как UTC. Командные `nutrition:extract`/`nutrition:import` остаются.


## ADR-035: Вес порции из каталога идёт в rerank только на вопрос о весе или сытности

**Decision:** `buildRerankMessages` добавляет кандидату `weight=N г` из `products.weight`, если запрос похож на вопрос о весе или сытности (`WEIGHT_QUESTION_RE`: «вес», «весит», «грамм», «сытн», «наесться», «порци»; «весь», «весёлый», «весна» не считаются), и тогда же добавляет правило `WEIGHT_RULE`. У кандидата с блоком `nutrition` вес каталога не передаётся: там есть свой `weight` (нетто по справочнику).
**Why:** 2026-12-22 на «Что сытнее Филадельфия или Ролл с крабом? Сравни по весу и цене» модель ответила «вес в меню не указан», хотя вес есть у 227 из 229 позиций Тюмени: `formatCandidate` его не выводил, а блок `nutrition` вопрос не включал (`NUTRITION_WORDS_RE` не ловит «по весу» и «сытнее»). Вес отдаётся только по запросу по той же причине, что и калории: иначе модель называет его в каждом ответе.
**Where:** [llm-prompts.ts](../../src/common/llm/llm-prompts.ts), тест `rerank-weight.spec.ts`.
**Consequences:** Вес каталога (брутто, его гость видит на карточке сайта) и масса нетто справочника расходятся на 15–35 г (Лава с крабом 220 и 200 г). На обычный вопрос модель называет вес каталога, на вопрос о КБЖУ — справочника; в одном ответе они не встречаются. `PROMPT_VERSION` кеша подсказок считается от промпта с пустым запросом, где `WEIGHT_RULE` нет, поэтому правка кеш не сбрасывает: подсказка про вес, ответ на которую уже закеширован, получит вес только после смены данных за ней.

## ADR-036: Глютен — понятие словаря исключений, состав сверяется со справочником КБЖУ

**Decision:**
- «Глютен» и «соевый соус» — понятия `CONCEPTS` в `ingredient-exclusions.ts` с флагом `reference`. Для них проверяется и состав каталога, и состав из справочника КБЖУ (`NutritionReferenceService.compositions`). Маркер хотя бы в одном источнике исключает блюдо.
- Полный состав справочника решает остальное. Без него при глютене исключают любой соус каталога и «Фирменный десерт» (`GLUTEN_UNDISCLOSED_SAUCES`). Обрезанный состав ничего не доказывает.
- Порции соевого соуса в комплекте (`соус соевый(35г) - 2шт`) из проверки вырезаются, а в ответ добавляется фраза, что этот соус содержит пшеницу.
- Запрос без глютена («безглютеновое», «целиакия», «глютен-фри» тоже) включает аллергийный режим: `allergy_risk`, `isAllergyRequest`. Весь прошедший фильтр каталог города идёт в кандидаты. Пустой ответ даёт аллергийный текст без «снять ограничения».

**Why:** 2026-12-22 на «Есть что-нибудь без глютена и без соевого соуса?» ассистент предложил два блюда, одно из них «Калифорния в кунжуте». По справочнику у неё в сурими «крахмал пшеничный». Слова «глютен» в каталоге нет, поэтому исключение работало по подстроке и ничего не отсекало, а кандидатами были случайные хиты вектора. Решения владельца продукта: соусы с нераскрытым составом исключать, соус в комплекте не мешает, справочник от 17.01.2024 считать актуальным.

**Where:**
- `src/modules/catalog/ingredient-exclusions.ts`, `catalog.service.ts` (`attachReference`);
- `nutrition-reference.service.ts` (`compositions`);
- `hybrid-retriever.service.ts`;
- `message-exclusions.ts`, `allergy-policy.ts`;
- spec `specs/026-gluten-free-filter/`.

**Consequences:**
- `CatalogModule` теперь импортирует `NutritionModule`.
- Маркеры подобраны против ложных срабатываний: нет `рож` (камедь рожкового дерева в 54 позициях), `печень`, голого `соев` (соевый лецитин). При этом `пш` поймает и «пшено», а `краб` — натуральный краб, что осторожно.
- Позиции справочника из разделов сетов, ланчей и Мастер Комбо перечисляют роллы, а не ингредиенты, поэтому для сравнения не берутся: сет проверяется по своим роллам.
- Для других аллергий пустой ответ по-прежнему советует снять ограничения. Это отложено с 2026-12-16.
- На проде 2026-12-22 резервная модель (failover) не выбрала ни одного блюда из 22 отфильтрованных: она видит исключение «глютен» и не может его подтвердить. Поэтому при глютене выбор модели добирается до 4 блюд из отфильтрованного шортлиста (`topUpSelection`), а текст ответа всё равно наш.

## ADR-037: Ответ по справочнику КБЖУ без строки о дате документа

**Decision:** Цифры и состав из справочника идут в ответ без строки «КБЖУ и состав — по справочнику сети на 17.01.2024». Ссылка `open_url` «Калорийность и состав» на PDF остаётся. Пометка «Калорийность указана по карточке товара» для цифр каталога и текст «данных нет» с телефоном не меняются. Это частично отменяет ADR-033.
**Why:** 2026-12-22 владелец продукта решил, что строка о дате в ответе лишняя: на «Сколько грамм риса в ролле Калифорния и какой у него состав?» она шла хвостом к и так длинному ответу. Источник гость видит по кнопке-ссылке на документ.
**Where:** `withNutritionNotice` в [nutrition-question.ts](../../src/modules/assistant/services/nutrition-question.ts).
**Consequences:** «Данных нет» теперь определяется явно (нет ни цифр справочника, ни цифр каталога), а не по пустому списку суффиксов. Дата документа по-прежнему пишется в `aiLogs` (`llmResponse.nutrition.document_date`). Контракт `specs/024-nutrition-reference/contracts/nutrition-answer.md` в этой части устарел.

## ADR-038: Подсказка набирает кандидатов по группам блюд, по очереди

**Decision:** Подсказка может задать `payload.category_groups`: группы из раздела меню и/или основ слов названия («суп», «запеч»). Меню ищется один раз, потом из каждой группы берутся все её блюда, и шортлист заполняется по кругу: группа за группой, до 30 мест. Группы лежат в payload, а не в `slots`. Модель видит у кандидата `group=`, получает заголовок подсказки вместо `retrieval_query`, а код добирает карточку другой группы, если модель выбрала всё из одной. В промпт rerank добавлены запреты: не говорить о температуре, с которой приедет блюдо, и о приготовлении сверх названия и состава; не писать, что каких-то блюд нет, если гость о них не спрашивал.
**Why:** 2026-12-23 на проде «🍲 Добавь что-нибудь горячее» ответила «Супов в этой подборке нет, а запечённые роллы приедут комнатной температуры: запекание даёт только румяную шапочку». Один поиск по «горячие блюда запеченные роллы суп» отдал все 30 мест роллам со словом «запеченный» (их около 20), а 7 супов и 16 ВОКов до модели не дошли. `slots` уходят в промпт как ограничения гостя, поэтому группы там читались бы как «гость просил суп». По той же причине модель получает заголовок подсказки: слова `retrieval_query` она принимала за требования гостя.
**Where:** [category-groups.ts](../../src/modules/assistant/services/category-groups.ts), `retrieveGroups` в [hybrid-retriever.service.ts](../../src/modules/rag/services/hybrid-retriever.service.ts), [shortlist-builder.service.ts](../../src/modules/assistant/services/shortlist-builder.service.ts), `nameWords` в [catalog.service.ts](../../src/modules/catalog/services/catalog.service.ts), `checkProducts` в [suggestion-eligibility.service.ts](../../src/modules/suggestions/services/suggestion-eligibility.service.ts). Спецификация `specs/027-preset-category-groups`.
**Consequences:** Подсказки без групп работают как раньше. Группа с разделом, которого нет в меню сети, пропускается с предупреждением в лог; если пропущены все, подсказка ищет обычным путём. «Ланчи и комбо» в группы горячего не входят: там же лежат холодные наборы. Смена групп меняет payload, а с ним и fingerprint кэша ответов подсказок, так что старый ответ перестаёт отдаваться сам. Новые правила промпта меняют `PROMPT_VERSION`, поэтому после выкладки обновятся все сохранённые ответы подсказок. Просьба горячего, набранная текстом («Добавь что-нибудь горячее», «…но без супов»), берёт группы подсказки `hot_food` той же сети (`hotFoodGroups`): группы, от которых гость отказался («без», «кроме», «не хочу»), убираются, названные («горячий суп», «только вок») остаются одни, раздел, выбранный моделью по слову «горячее», не применяется. Иначе модель относит «горячее» к slug `goryachie-blyuda`, а это «Супы и салаты».

## ADR-039: Админка на русском через переводы AdminJS, подписи полей остаются в файлах ресурсов

**Decision:** Язык AdminJS — `ru`, единственный. Встроенного русского пакета в AdminJS 7.8 нет, поэтому полный набор ключей `en/translation.json` переведён в `locale/ru.ts`. Подписи полей и действий по-прежнему пишутся как `label` рядом с полем в `resources/*.resource.ts`, а `localizeResource()` превращает их в `options.translations.ru` ресурса и добавляет его название. Значения `job_type` и `status` у заданий импорта получили русские `availableValues`. Плашка «made with love» отключена.
**Why:** 2026-12-23 владелец попросил перевести админку полностью. Выяснилось, что AdminJS вообще не читает `label` у полей и действий: текст берётся только из переводов. Поэтому русские подписи из ресурсов не показывались, и в интерфейсе были сырые имена колонок (`is_active`, `trigger-city-import`).
**Where:** [ru.ts](../../src/modules/admin/locale/ru.ts), [localize-resource.ts](../../src/modules/admin/locale/localize-resource.ts), `locale` в [admin.module.ts](../../src/modules/admin/admin.module.ts).
**Consequences:** Новое поле переводится одной строкой `label` в ресурсе. Новый ресурс оборачивается в `localizeResource(..., 'Название')`. Две ловушки AdminJS: (1) в `ruBaseTranslation` нельзя класть `resources: {}`, потому что после flatten/unflatten пустой ключ затирает переводы ресурсов; (2) хлебные крошки переводят своё действие без id ресурса, поэтому подписи своих действий дублируются в глобальные `actions` (`collectActionLabels`). Календарь (react-datepicker внутри design-system) локаль не принимает, названия месяцев в нём английские.

## ADR-040: Карточки ответа разбиты по разделам меню в отдельном блоке `groups`

**Decision:** У ответа `product-answer` есть поле `groups: [{ category_id, name, product_ids }]`. Разделы идут в порядке меню (`categories.order_index`), карточки внутри раздела — в порядке, который выбрала модель. Сам `cards[]` не меняется и не пересортировывается: `groups` только ссылаются на его `product_id`. Товар относится к разделу по `products.category_id`: сначала ищется совпадение с `category_id` или `slug` справочника, потом с названием раздела по `category_name`. Разделы, которых нет в справочнике, идут после известных под своим `category_name`, а товары без раздела собираются в «Другое» в самом конце. Ответ без карточек получает `groups: []`.
**Why:** 2026-12-23 владелец попросил, чтобы товары в ответе группировались по категориям, а не шли общим списком. Выбран отдельный блок, а не пересортировка `cards`: так старые клиенты ничего не замечают, а фронт рисует заголовки разделов сам. Сопоставление по названию нужно потому, что на живом каталоге у товаров стоит id подкатегории (`SUB-…`), которого в справочнике нет (см. `test/integration/category-filter.test.ts`).
**Where:** [card-groups.ts](../../src/modules/assistant/services/card-groups.ts), `handle()` / `groupsFor()` в [assistant-orchestrator.service.ts](../../src/modules/assistant/services/assistant-orchestrator.service.ts), `CardGroupDto` в [product-answer.response.dto.ts](../../src/modules/assistant/dto/product-answer.response.dto.ts).
**Consequences:** Группы считаются в одном месте, в конце `handle()`, поэтому они есть у любого ответа: от модели, из кэша подсказок и из fallback. Это два дополнительных запроса (товары ответа и справочник разделов сети). В кэш ответов подсказок группы не пишутся и каждый раз считаются заново, так что изменения меню видны сразу. Если запрос упал, ответ всё равно уходит, просто все карточки оказываются в «Другое». Подкатегория с тем же названием, что у раздела, попадает в этот раздел, а подкатегория с другим названием становится отдельной группой.

## ADR-041: Модель читает заголовок нажатой подсказки, а не её `retrieval_query`

**Decision:** Для любой подсказки (не только с группами, как в ADR-038) `user_request` в rerank — заголовок кнопки без эмодзи (`presetTitle`). `retrieval_query` идёт только в поиск. Если заголовок пуст (одни эмодзи), остаётся `retrieval_query`. Заголовок входит в отпечаток кэша ответов подсказок.
**Why:** 2026-12-23 на «🍤 Роллы с креветкой» (`retrieval_query: 'роллы с креветкой tempura'`) модель прочитала «tempura» как требование гостя: по правилу «подходит не всё — скажи об этом» оставила три ролла в темпуре и объяснила разницу составом, хотя роллов с креветкой в меню больше десятка.
**Where:** `handle()` в [assistant-orchestrator.service.ts](../../src/modules/assistant/services/assistant-orchestrator.service.ts), `fingerprint()` в [suggestion-answer-cache.service.ts](../../src/modules/assistant/services/suggestion-answer-cache.service.ts), тест [preset-request.test.ts](../../test/integration/preset-request.test.ts).
**Consequences:** Поисковые слова подсказки можно расширять синонимами, не боясь сузить ответ. Заголовок теперь влияет на ответ: переименование подсказки в админке сбрасывает её кэш. После выкладки все закэшированные ответы подсказок пересчитаются один раз.

## ADR-042: Текст ответа о блюдах не пересказывает карточки

**Decision:** В промпте подбора (`buildRerankMessages`) `reply_text` сокращён до одного-двух предложений и не повторяет цену, состав и список блюд, если гость о них не спрашивал: вместо этого общая черта выбранных блюд или чем они различаются. Блюдо называется, только если оно само ответ («ближе всего к Филадельфии — …»). Число людей и бюджет звучат, только если гость написал их сам. Блюда не называются популярными, хитами или новинками без данных. Правило о ₽ в `TONE` стало форматным: «Цену, если она нужна в тексте, пиши со знаком ₽».
**Why:** 2026-12-24 владелец указал на лишние детали; прогон всех пресетов ([2026-12-23-presets-audit.md](../../data/dialogs/2026-12-23-presets-audit.md)) нашёл пересказ карточек в 20 из 39 подборок, в том числе с ошибками в этих деталях (цена мидий «в пределах 249–269 ₽» при 239 ₽) и с числами пресета, которых гость не называл («из трёх человек»).
**Where:** `TONE` и правила `reply_text` в [llm-prompts.ts](../../src/common/llm/llm-prompts.ts), тесты в [llm-prompts-style.spec.ts](../../src/common/llm/tests/llm-prompts-style.spec.ts).
**Consequences:** Меняется текст всех ответов о блюдах, не только пресетов. Версия промпта входит в отпечаток кэша подсказок, так что старые ответы пересчитаются. Вопросы о составе, калорийности, цене и разнице блюд по-прежнему получают эти данные в тексте.

## ADR-043: Бюджет нажатой подсказки не передаётся модели, число людей передаётся

**Decision:** Когда гость нажал подсказку и ничего не дописал, `constraints` в rerank идут без `budget_max` (`withoutPresetBudget`). Поиск бюджет уже применил. `people_count` остаётся.
**Why:** 2026-12-24 после ADR-042 модель всё ещё писала числа пресета: «до 700 ₽» в «Быстром перекусе», «На шестерых» в «На большую компанию». Попробовали убрать оба поля. С бюджетом стало лучше: текст без суммы, карточки те же. Без числа людей «Обед в офис» стал подбирать мини-сет «Для себя любимой», онигири и комбо на одного, а «Набор на компанию» почти совпал с «На большую компанию». Поэтому `people_count` вернули.
**Where:** `handle()` и `withoutPresetBudget()` в [assistant-orchestrator.service.ts](../../src/modules/assistant/services/assistant-orchestrator.service.ts), тест [preset-request.test.ts](../../test/integration/preset-request.test.ts).
**Consequences:** Сумма из пресета больше не звучит. Число людей модель по-прежнему может назвать: от этого удерживает только правило ADR-042, и оно срабатывает не всегда. Если это мешает, лучше переписать сам пресет (например, «Обед в офис на 5 человек» в заголовке), а не прятать число от модели.

## ADR-044: jsonb-поля подсказок в AdminJS правятся как JSON-текст

**Decision:** Колонки `payload`, `availability_rules`, `fallback_payload`, `allowed_br`, `screen_contexts` у `assistant_suggestions` показываются и правятся своим компонентом `JsonField`: он собирает значение из плоских ключей (`flat.get`) в форматированный JSON и отдаёт форме весь текст под именем колонки. `before`-хук действий new/edit (`jsonFieldsBeforeHook`) выкидывает плоские ключи `column.*`, парсит текст, проверяет форму (объект или массив, обязательность) и пишет в колонку `JSON.stringify`. Неверный JSON → `ValidationError` adminjs с сообщением под полем, запись не меняется.
**Why:** 2026-12-24 на странице редактирования пресета не было видно `retrieval_query`. AdminJS делает jsonb плоским (`payload.slots.budget_max`, …), а textarea читает `params.payload`, которого после этого нет: поле было пустым. Сохранить формой тоже было нельзя: плоские ключи уходили в knex как имена колонок, а числа приходили строками («1000»). JS-массив pg отправил бы как Postgres-массив, который jsonb не принимает, поэтому в колонку пишется текст.
**Where:** [json-field.tsx](../../src/modules/admin/components/json-field.tsx), [json-fields.ts](../../src/modules/admin/resources/json-fields.ts), [suggestions.resource.ts](../../src/modules/admin/resources/suggestions.resource.ts), регистрация в [admin.module.ts](../../src/modules/admin/admin.module.ts).
**Consequences:** Типы в JSON сохраняются как написаны. Колонка, пришедшая только плоскими ключами (без редактора на форме), не трогается. У других ресурсов с jsonb в textarea (`admin_rules`, `products.allergens/tags`, `nutrition_documents.aliases`, `import_jobs.stats`) та же проблема; чинится подключением тех же компонента и хука со своими правилами.

## ADR-045: Подсказка с группами отвечает 4–5 разделами до 6 блюд, лимиты в «Правилах ответов»

**Decision:** Ответ подсказки с `category_groups` содержит блюда от `min_answer_groups` до `max_answer_groups` разделов, не больше `max_cards_per_group` блюд в разделе (по умолчанию 4 / 5 / 6, колонки `admin_rules`). Модель получает `max_cards = макс. разделов × 2` и правило с этими числами. После валидатора `applyGroupLimits` оставляет разделы в порядке модели (лишние уходят), обрезает раздел до лимита, добавляет недостающие разделы по рангу шортлиста и дополняет каждый раздел лучшими кандидатами. Шортлист с группами = `max(30, min(групп × блюд, 60))`. Лимиты читаются на каждый ответ (`AdminRulesService.getGroupLimits`), входят в отпечаток кэша подсказок. Заменяет FR-010 spec 027 («хотя бы две группы»). Ответы без групп не меняются (5 карточек из env).
**Why:** 2026-12-24 у «💸 Что заказать до 1000 ₽?» после 8 групп в ответе было 5 карточек по одной из раздела; владелец попросил минимум 4 раздела, максимум 5, до 6 блюд в каждом и вынести числа в настройки. Модель выбирает только «головы» разделов: 30 позиций с причинами заметно удлинили бы её ответ.
**Where:** `applyGroupLimits` в [category-groups.ts](../../src/modules/assistant/services/category-groups.ts), `handle()` в [assistant-orchestrator.service.ts](../../src/modules/assistant/services/assistant-orchestrator.service.ts), `groupedShortlistSize` в [shortlist-builder.service.ts](../../src/modules/assistant/services/shortlist-builder.service.ts), `groupsRule` в [llm-prompts.ts](../../src/common/llm/llm-prompts.ts), [group-limits.ts](../../src/modules/admin/resources/group-limits.ts), [admin-rules.resource.ts](../../src/modules/admin/resources/admin-rules.resource.ts), spec [029](../../specs/029-group-answer-limits/spec.md).
**Consequences:** Хвост каждого раздела выбирает поиск, а не модель. Промпт с группами длиннее (до 60 кандидатов). Поле «Макс. карточек в ответе» в «Правилах ответов» по-прежнему ни на что не влияет. jsonb-поля «Правил ответов» (`banned_phrases`, `fallback_templates`) переведены на `JsonField` (ADR-044): без этого форму нельзя было сохранить.
