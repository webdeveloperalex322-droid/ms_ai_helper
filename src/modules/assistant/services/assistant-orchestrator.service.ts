import { Injectable, Inject, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DATABASE_TOKEN, DrizzleDB } from '../../../database/database.module';
import {
  aiLogs,
  assistantSuggestions,
  cities,
  cityProducts,
  products,
  type CachedSuggestionAnswer,
} from '../../../database/schema';
import { IntentSlotParserService } from './intent-slot-parser.service';
import { ShortlistBuilderService } from './shortlist-builder.service';
import { ResponseValidatorService } from './response-validator.service';
import { FallbackService } from './fallback.service';
import { allergyRefusal, isAllergyRequest, withAllergyNotice } from './allergy-policy';
import { withDietNotice } from './diet-policy';
import { shortComposition } from './answer-polish';
import { complaintReply } from './guest-request';
import { InfoAnswerService } from './info-answer.service';
import { normalizeMessage } from './normalize-message';
import {
  SuggestionAnswerCacheService,
  type SuggestionCacheKey,
} from './suggestion-answer-cache.service';
import { LLM_PROVIDER_TOKEN, LLMProvider, IntentResult } from '../providers/llm.provider.interface';
import { eq, and, count } from 'drizzle-orm';
import { randomUUID } from 'crypto';

const DEFAULT_SUPPORT_PHONE = '8 (800) 707-55-50';

export interface AssistantRequest {
  requestId?: string;
  sessionId?: string;
  rn: string;
  br: string;
  target: string;
  screenContext?: string;
  userMessage?: string;
  suggestionId?: string;
  channel?: string;
}

export interface AssistantResponse {
  request_id: string;
  reply_text: string;
  cards: Array<{
    product_id: string;
    name: string;
    price: number;
    currency: string;
    image_url?: string;
    reason: string;
    ui_action: string;
  }>;
  quick_replies: string[];
  actions: any[];
  need_clarification: boolean;
  clarification_question?: string | null;
  debug?: any;
}

/** Stores a fresh answer to the suggestion; does nothing when the answer must not be cached. */
type RememberAnswer = (answer: AssistantResponse) => Promise<void>;

const showProducts = (cards: AssistantResponse['cards']) => [
  { type: 'show_products', product_ids: cards.map((c) => c.product_id) },
];

const toCached = (answer: AssistantResponse): CachedSuggestionAnswer => ({
  reply_text: answer.reply_text,
  selected: answer.cards.map(({ product_id, reason }) => ({ product_id, reason })),
  quick_replies: answer.quick_replies,
  actions: answer.cards.length ? [] : answer.actions,
  need_clarification: answer.need_clarification,
  clarification_question: answer.clarification_question ?? null,
});

@Injectable()
export class AssistantOrchestratorService {
  private readonly logger = new Logger(AssistantOrchestratorService.name);

  constructor(
    @Inject(DATABASE_TOKEN) private readonly db: DrizzleDB,
    @Inject(LLM_PROVIDER_TOKEN) private readonly llmProvider: LLMProvider,
    private readonly intentParser: IntentSlotParserService,
    private readonly shortlistBuilder: ShortlistBuilderService,
    private readonly validator: ResponseValidatorService,
    private readonly fallback: FallbackService,
    private readonly config: ConfigService,
    private readonly infoAnswer: InfoAnswerService,
    private readonly answerCache: SuggestionAnswerCacheService,
  ) {}

  async handle(request: AssistantRequest): Promise<AssistantResponse> {
    const requestId = request.requestId ?? randomUUID();
    const start = Date.now();

    // Pre-flight: city active check (FR-003, FR-010)
    const [cityRow] = await this.db
      .select({ isActive: cities.isActive })
      .from(cities)
      .where(and(eq(cities.rn, request.rn), eq(cities.br, request.br)))
      .limit(1);
    if (!cityRow?.isActive) {
      return this.buildEmptyStatusResponse(requestId);
    }

    // Pre-flight: active products count check (FR-004, FR-010)
    const [countRow] = await this.db
      .select({ total: count() })
      .from(products)
      .innerJoin(cityProducts, eq(cityProducts.productId, products.id))
      .where(
        and(
          eq(cityProducts.rn, request.rn),
          eq(cityProducts.br, request.br),
          eq(cityProducts.target, request.target),
          eq(products.isActive, true),
          eq(cityProducts.isAvailable, true),
        ),
      );
    if ((countRow?.total ?? 0) === 0) {
      return this.buildEmptyStatusResponse(requestId);
    }

    let intentResult: IntentResult;
    let retrievalQuery: string | undefined;
    let fallbackPayload: any = null;
    let remember: RememberAnswer = async () => undefined;

    try {
      // 1. Resolve intent from suggestion or user message
      if (request.suggestionId) {
        const suggestionResult = await this.loadSuggestion(
          request.suggestionId,
          request.rn,
          request.br,
          request.target,
        );

        if (!suggestionResult) {
          const resp = this.fallback.forInvalidResponse();
          await this.logRequest(
            requestId,
            request,
            null,
            [],
            [],
            'suggestion_not_found',
            Date.now() - start,
            true,
            resp.reply_text,
          );
          return this.buildResponse(requestId, resp);
        }

        intentResult = this.intentParser.parseFromPayload(suggestionResult.payload);
        retrievalQuery = suggestionResult.payload.retrieval_query;
        fallbackPayload = suggestionResult.fallbackPayload;

        // Words sent along with the suggestion change the answer, and allergies are never cached.
        if (!request.userMessage && !isAllergyRequest(undefined, intentResult.slots)) {
          const key: SuggestionCacheKey = {
            rn: request.rn,
            br: request.br,
            target: request.target,
            suggestionId: request.suggestionId,
          };
          const fingerprint = await this.answerCache.fingerprint(key, suggestionResult);
          if (fingerprint) {
            const cached = await this.answerCache.get(key, fingerprint);
            const answer = cached && (await this.fromCache(requestId, request, cached));
            if (answer) {
              await this.logRequest(
                requestId,
                request,
                intentResult,
                [],
                answer.cards.map((c) => c.product_id),
                'valid',
                Date.now() - start,
                false,
                answer.reply_text,
                { cacheHit: true },
              );
              return answer;
            }
            remember = (fresh) => this.answerCache.put(key, fingerprint, toCached(fresh));
          }
        }
      } else if (request.userMessage) {
        this.infoAnswer.prefetch(request.userMessage);
        intentResult = await this.intentParser.parse(request.userMessage, {
          rn: request.rn,
          target: request.target,
          screenContext: request.screenContext,
        });
      } else {
        const resp = this.fallback.forUnsupportedIntent();
        return this.buildResponse(requestId, resp);
      }

      // 2. Complaint or order status: we cannot see orders, so hand over to the support line.
      if (intentResult.intent === 'complaint') {
        const phone = this.config.get<string>('SUPPORT_PHONE') ?? DEFAULT_SUPPORT_PHONE;
        const reply = complaintReply(request.userMessage, phone);
        await this.logRequest(
          requestId,
          request,
          intentResult,
          [],
          [],
          'complaint',
          Date.now() - start,
          false,
          reply.reply_text,
        );
        return this.buildResponse(requestId, reply);
      }

      // 2a. Handle unsupported intent
      if (intentResult.intent === 'unsupported') {
        const resp = this.fallback.forUnsupportedIntent();
        await this.logRequest(
          requestId,
          request,
          intentResult,
          [],
          [],
          'unsupported_intent',
          Date.now() - start,
          true,
          resp.reply_text,
        );
        return this.buildResponse(requestId, resp);
      }

      // 2b. Service question: answered from the site knowledge base, no product shortlist.
      if (intentResult.intent === 'info_question') {
        return this.handleInfoQuestion(
          requestId,
          request,
          intentResult,
          request.userMessage ?? retrievalQuery ?? '',
          fallbackPayload,
          start,
          remember,
        );
      }

      // 2c. Allergy: the wording is ours, not the model's, and an allergen we cannot recognise
      // in a composition gets no suggestions at all (spec 013, FR-013, FR-014).
      const refusal = allergyRefusal(request.userMessage, intentResult.slots);
      if (refusal) {
        await this.logRequest(
          requestId,
          request,
          intentResult,
          [],
          [],
          'allergy_unverifiable',
          Date.now() - start,
          true,
          refusal.reply_text,
        );
        return this.buildResponse(requestId, refusal);
      }
      const slots = intentResult.slots;
      const isAllergy = isAllergyRequest(request.userMessage, slots);

      // 3. Build shortlist
      const { candidates: shortlist, categoryLabel } = await this.shortlistBuilder.buildWithContext(
        intentResult,
        request.rn,
        request.br,
        request.target,
        retrievalQuery,
        request.userMessage,
      );

      // The fixed allergy and diet wording shows each dish's composition instead of one phrase.
      const compositions = new Map(
        shortlist.map((c) => [c.product_id, shortComposition(c.ingredients)] as const),
      );
      const withNotices = (answer: AssistantResponse) =>
        withDietNotice(isAllergy ? withAllergyNotice(answer, slots, compositions) : answer, slots, {
          isAllergy,
          compositions,
        });

      if (shortlist.length === 0) {
        const resp = request.suggestionId
          ? this.fallback.forSuggestionEmpty(fallbackPayload)
          : this.fallback.forEmptyResult(intentResult.slots, categoryLabel);
        const built = this.buildResponse(requestId, resp);
        const answer = slots.diet && !isAllergy ? withNotices(built) : built;
        await this.logRequest(
          requestId,
          request,
          intentResult,
          [],
          [],
          'empty_result',
          Date.now() - start,
          true,
          answer.reply_text,
        );
        return answer;
      }

      const shortlistIds = shortlist.map((c) => c.product_id);

      // 4. LLM rerank
      let llmResult;
      const maxCards = this.config.get<number>('MAX_CARDS_IN_RESPONSE') ?? 5;
      const llmTimeout = this.config.get<number>('LLM_TIMEOUT_MS') ?? 6000;

      try {
        llmResult = await Promise.race([
          this.llmProvider.rerankAndAnswer({
            user_request: request.userMessage ?? retrievalQuery ?? '',
            constraints: intentResult.slots,
            candidates: shortlist,
            max_cards: maxCards,
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('LLM timeout')), llmTimeout),
          ),
        ]);
      } catch (err) {
        this.logger.warn(`LLM failed: ${err}. Using fallback.`);
        const answer = withNotices(
          this.buildResponse(requestId, this.fallback.forLLMTimeout(shortlist)),
        );
        await this.logRequest(
          requestId,
          request,
          intentResult,
          shortlistIds,
          [],
          'llm_timeout',
          Date.now() - start,
          true,
          answer.reply_text,
        );
        return answer;
      }

      // 5. Validate
      const validationResult = await this.validator.validate(llmResult, {
        rn: request.rn,
        br: request.br,
        target: request.target,
        slots: intentResult.slots,
        shortlistIds,
        maxCards,
        userMessage: request.userMessage,
      });

      if (!validationResult.valid && validationResult.sanitized.selected.length === 0) {
        const resp = this.fallback.forInvalidResponse();
        await this.logRequest(
          requestId,
          request,
          intentResult,
          shortlistIds,
          [],
          'validation_all_failed',
          Date.now() - start,
          true,
          resp.reply_text,
        );
        return this.buildResponse(requestId, resp);
      }

      const sanitized = validationResult.sanitized;
      const selectedIds = sanitized.selected.map((s) => s.product_id);

      // 6. Build product cards from validated selection + DB hydration
      const cards = await this.buildCards(
        sanitized.selected,
        request.rn,
        request.br,
        request.target,
      );

      const answer = withNotices({
        request_id: requestId,
        reply_text: sanitized.reply_text,
        cards,
        quick_replies: sanitized.quick_replies ?? [],
        actions: cards.length ? showProducts(cards) : [],
        need_clarification: sanitized.need_clarification ?? false,
        clarification_question: sanitized.clarification_question ?? null,
      });

      // 7. Log
      await this.logRequest(
        requestId,
        request,
        intentResult,
        shortlistIds,
        selectedIds,
        validationResult.valid ? 'valid' : 'partially_valid',
        Date.now() - start,
        false,
        answer.reply_text,
      );
      if (answer.cards.length) await remember(answer);

      return answer;
    } catch (err) {
      this.logger.error(`Orchestrator error: ${err}`);
      const resp = this.fallback.forInvalidResponse();
      await this.logRequest(
        requestId,
        request,
        null,
        [],
        [],
        'orchestrator_error',
        Date.now() - start,
        true,
        resp.reply_text,
      ).catch(() => {});
      return this.buildResponse(requestId, resp);
    }
  }

  private async handleInfoQuestion(
    requestId: string,
    request: AssistantRequest,
    intentResult: IntentResult,
    question: string,
    fallbackPayload: { reply_text: string; quick_replies: string[] } | null,
    start: number,
    remember: RememberAnswer,
  ): Promise<AssistantResponse> {
    const info = await this.infoAnswer.answer({
      question,
      rn: request.rn,
      br: request.br,
      target: request.target,
    });

    if (info.kind === 'empty') {
      // Knowledge base empty for this city: behave exactly as before this feature.
      const resp = request.suggestionId
        ? this.fallback.forSuggestionEmpty(fallbackPayload)
        : this.fallback.forUnsupportedIntent({ service: false });
      await this.logRequest(
        requestId,
        request,
        intentResult,
        [],
        [],
        'info_empty',
        Date.now() - start,
        true,
        resp.reply_text,
        { llmResponse: { kind: 'info', sources: [], not_found: true } },
      );
      return this.buildResponse(requestId, resp);
    }

    await this.logRequest(
      requestId,
      request,
      intentResult,
      [],
      [],
      `info_${info.kind}`,
      Date.now() - start,
      info.kind === 'timeout',
      info.reply_text,
      {
        llmResponse: {
          kind: 'info',
          sources: info.sources,
          not_found: info.kind === 'not_found',
        },
      },
    );

    const answer: AssistantResponse = {
      request_id: requestId,
      reply_text: info.reply_text,
      cards: [],
      quick_replies: info.quick_replies,
      actions: info.actions,
      need_clarification: false,
      clarification_question: null,
    };
    if (info.kind === 'answer') await remember(answer);
    return answer;
  }

  /** Null when a dish is gone from the menu: the answer has to be built again. */
  private async fromCache(
    requestId: string,
    request: AssistantRequest,
    cached: CachedSuggestionAnswer,
  ): Promise<AssistantResponse | null> {
    const cards = await this.buildCards(cached.selected, request.rn, request.br, request.target);
    if (cards.length < cached.selected.length) return null;

    return {
      request_id: requestId,
      reply_text: cached.reply_text,
      cards,
      quick_replies: cached.quick_replies,
      actions: cards.length ? showProducts(cards) : cached.actions,
      need_clarification: cached.need_clarification,
      clarification_question: cached.clarification_question,
    };
  }

  private async loadSuggestion(suggestionId: string, rn: string, br: string, target: string) {
    const [suggestion] = await this.db
      .select()
      .from(assistantSuggestions)
      .where(eq(assistantSuggestions.id, suggestionId))
      .limit(1);

    if (!suggestion || !suggestion.enabled) return null;

    // Check target
    if (suggestion.target !== target) return null;

    // Check allowed_br
    const allowedBr = suggestion.allowedBr as string[] | null;
    if (allowedBr?.length && !allowedBr.includes(br)) return null;

    // Check period
    const now = new Date();
    if (suggestion.activeFrom && suggestion.activeFrom > now) return null;
    if (suggestion.activeTo && suggestion.activeTo < now) return null;

    return suggestion;
  }

  private async buildCards(
    selected: Array<{ product_id: string; reason: string }>,
    rn: string,
    br: string,
    target: string,
  ) {
    await import('../../catalog/services/catalog.service'); // ensure module is loaded
    // Hydrate from DB via catalog
    const cards = await Promise.all(
      selected.map(async (s) => {
        try {
          const { products, cityProducts } = await import('../../../database/schema');
          const { eq, and } = await import('drizzle-orm');

          const rows = await this.db
            .select()
            .from(cityProducts)
            .innerJoin(products, eq(cityProducts.productId, products.id))
            .where(
              and(
                eq(products.id, s.product_id),
                eq(cityProducts.rn, rn),
                eq(cityProducts.br, br),
                eq(cityProducts.target, target),
              ),
            )
            .limit(1);

          if (!rows.length) return null;
          const row = rows[0];

          return {
            product_id: row.products.id,
            name: row.products.name,
            price: parseFloat(String(row.city_products.price)) || 0,
            currency: row.city_products.currency ?? 'RUB',
            image_url: row.products.imageUrl ?? undefined,
            reason: s.reason,
            ui_action: 'show_product_card',
          };
        } catch {
          return null;
        }
      }),
    );

    return cards.filter(Boolean) as NonNullable<(typeof cards)[number]>[];
  }

  private buildEmptyStatusResponse(requestId: string): AssistantResponse {
    return {
      request_id: requestId,
      reply_text: '',
      cards: [],
      quick_replies: [],
      actions: [],
      need_clarification: false,
      clarification_question: null,
    };
  }

  private buildResponse(requestId: string, fallbackResp: any): AssistantResponse {
    return {
      request_id: requestId,
      reply_text: fallbackResp.reply_text,
      cards: fallbackResp.cards ?? [],
      quick_replies: fallbackResp.quick_replies ?? [],
      actions: fallbackResp.actions ?? [],
      need_clarification: fallbackResp.need_clarification ?? false,
      clarification_question: fallbackResp.clarification_question ?? null,
    };
  }

  private async logRequest(
    requestId: string,
    request: AssistantRequest,
    intentResult: IntentResult | null,
    retrievedIds: string[],
    selectedIds: string[],
    validationStatus: string,
    latencyMs: number,
    fallbackUsed: boolean,
    replyText: string,
    extra: { llmResponse?: Record<string, unknown>; cacheHit?: boolean } = {},
  ): Promise<void> {
    try {
      await this.db.insert(aiLogs).values({
        llmResponse: extra.llmResponse ?? null,
        replyText,
        cacheHit: extra.cacheHit ?? false,
        requestId,
        sessionId: request.sessionId ?? null,
        rn: request.rn,
        br: request.br,
        target: request.target,
        userMessage: request.userMessage ?? null,
        normalizedMessage: request.userMessage ? normalizeMessage(request.userMessage) : null,
        intent: intentResult?.intent ?? null,
        slots: intentResult?.slots ?? null,
        suggestionId: request.suggestionId ?? null,
        retrievedProductIds: retrievedIds,
        selectedProductIds: selectedIds,
        validationStatus,
        fallbackUsed,
        latencyMs,
        createdAt: new Date(),
      });
    } catch (err) {
      this.logger.warn(`Failed to log request: ${err}`);
    }
  }
}
