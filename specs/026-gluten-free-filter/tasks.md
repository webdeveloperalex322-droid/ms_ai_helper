# Tasks: Подбор блюд без глютена

**Input**: Design documents from `specs/026-gluten-free-filter/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/gluten-answer.md

**Tests**: The project covers every exclusion rule with unit specs (spec 013), so test tasks are included.

## Phase 1: Setup

- [X] T001 Write the verification question list (10+ phrasings from quickstart.md) to data/dialogs/026-gluten.txt

## Phase 2: Foundational (blocks every story)

- [X] T002 Add `ReferenceComposition` and `compositions(rn, br, names)` to src/modules/nutrition/services/nutrition-reference.service.ts: match names with the cached matcher, skip rows of sections «Сеты», «Локальные сеты», «Мастер Комбо», «Ланчи», join size variants (complete only if all are), return an empty map on any error (research R6)
- [X] T003 [P] Tests for `compositions` in src/modules/nutrition/tests/nutrition-reference.spec.ts: matched dish, set-section row skipped, unmatched name absent, failure → empty map
- [X] T004 Add optional `reference` field to `ProductComposition` and optional `reference` flag to concepts in src/modules/catalog/ingredient-exclusions.ts (data-model.md)
- [X] T005 Import `NutritionModule` in src/modules/catalog/catalog.module.ts and inject `NutritionReferenceService` with `@Optional()` into src/modules/catalog/services/catalog.service.ts

## Phase 3: User Story 1 - Подбор блюд без глютена (P1) 🎯 MVP

**Goal**: Only dishes without gluten markers (reference or catalogue) are suggested, from the whole city menu.

**Independent Test**: «Есть что-нибудь без глютена?» returns ≥4 dishes, no «Калифорния», no tempura; «Филадельфия классика» passes.

- [X] T006 [US1] Add concept `глютен` (triggers and stems from research R4, gluten undisclosed sauces from R3) and the verdict rules of data-model.md to `violatesExclusions` in src/modules/catalog/ingredient-exclusions.ts: reference text checked for `reference` concepts, incomplete reference proves nothing, undisclosed sauces only without a complete reference
- [X] T007 [P] [US1] Tests in src/modules/catalog/tests/ingredient-exclusions.spec.ts: surimi with «крахмал пшеничный» in reference excluded; «камедь рожкового дерева» not a marker; «пш.мука» marker; tempura in catalogue excluded even with clean reference; спайси соус excluded without reference, kept with complete clean reference; unknown composition excluded; set with a tempura roll excluded; clean Филадельфия kept; «манго» not a marker
- [X] T008 [US1] In src/modules/catalog/services/catalog.service.ts attach `reference` (from `compositions`) to the filtered products and to the rows of `loadCompositions` when an exclusion maps to a `reference` concept; export a helper `needsReference(terms)` from src/modules/catalog/ingredient-exclusions.ts
- [X] T009 [US1] In src/modules/rag/services/hybrid-retriever.service.ts append every filtered product to the candidates when `needsReference(filters.excludedIngredients)` (research R7)
- [X] T010 [P] [US1] Test in src/modules/rag/tests (existing hybrid retriever spec) that a gluten exclusion appends products the search did not rank
- [X] T011 [US1] Recognise «безглютенов…», «глютен-фри», «gluten free», «целиаки…» in `extractExclusions` in src/modules/assistant/services/message-exclusions.ts (returns `глютен`); keep «без глютена» through the REFUSAL list
- [X] T012 [P] [US1] Tests in src/modules/assistant/tests for message-exclusions: «без глютена», «безглютеновые роллы», «у меня целиакия», «непереносимость глютена», «глютен мне можно» (nothing)

## Phase 4: User Story 2 - Аллергийный режим для глютена (P1)

**Goal**: A gluten request is answered with the allergy wording, never refused, never told to drop limits.

**Independent Test**: «что есть без глютена?» → allergy notice, no guarantee, no «снять ограничения»; empty result → «Уточните варианты у ресторана».

- [X] T013 [US2] `isAllergyRequest` true when exclusions include the `глютен` concept, in src/modules/assistant/services/allergy-policy.ts
- [X] T014 [US2] Set `allergy_risk = true` when merged exclusions include `глютен` in src/modules/assistant/services/intent-slot-parser.service.ts
- [X] T015 [US2] Empty shortlist with a gluten exclusion answers with `withAllergyNotice` instead of `forEmptyResult` in src/modules/assistant/services/assistant-orchestrator.service.ts
- [X] T016 [P] [US2] Tests: allergy-policy spec (gluten → allergy, «непереносимость глютена» not refused) and orchestrator spec (empty gluten result has no «снять ограничения», quick_replies empty) in src/modules/assistant/tests

## Phase 5: User Story 3 - Соевый соус в комплекте и в рецепте (P2)

**Goal**: Soy sauce packets do not exclude a dish; soy sauce in the recipe does; the guest is told packets contain wheat.

**Independent Test**: set of clean rolls with «Соус соевый(35г) - 2шт» passes and the reply mentions the packet sauce.

- [X] T017 [US3] Strip soy sauce packets (`соус соев…(NNг) - Kшт`) before text checks and add concept `соевый соус` (`reference: true`) in src/modules/catalog/ingredient-exclusions.ts; export `hasSoyPacket(ingredients)`
- [X] T018 [US3] Append «Соевый соус, который кладут в комплект, содержит пшеницу, его можно не брать.» in `withAllergyNotice` when gluten is excluded and a card has a soy packet, in src/modules/assistant/services/allergy-policy.ts; pass the packet ids from src/modules/assistant/services/assistant-orchestrator.service.ts
- [X] T019 [P] [US3] Tests: packet not a violation, «унаги соус» is, «без соевого соуса» excludes unagi/teriyaki, soy sauce product itself excluded; reply has the packet phrase (src/modules/catalog/tests/ingredient-exclusions.spec.ts, src/modules/assistant/tests)

## Phase 6: Polish

- [X] T020 Add ADR-036 to docs/knowledge/decisions.md (gluten as concept, reference + catalogue union, soy packets)
- [X] T021 Run `pnpm test`, `pnpm build`, lint only changed files (memory: lint EOL churn)
- [X] T022 Local check per quickstart.md: run the question list and save to data/dialogs/2026-12-22-026-gluten.md, verify the expectations

## Dependencies

- T002–T005 block all stories.
- US1 (T006–T012) is the MVP. US2 depends on the `глютен` concept from T006. US3 depends on T006 (same file).
- T007, T010, T012, T016, T019 can run in parallel with code of other files once their code task is done.

## Implementation Strategy

US1 → check → US2 → US3 → Polish. Each stage keeps `pnpm test` green.
