import { Injectable, Inject, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DATABASE_TOKEN, DrizzleDB } from '../../../database/database.module';
import {
  aiLogs,
  assistantSuggestions,
  categories,
  cities,
  cityProducts,
  products,
  type CachedSuggestionAnswer,
} from '../../../database/schema';
import { IntentSlotParserService } from './intent-slot-parser.service';
import { ShortlistBuilderService } from './shortlist-builder.service';
import {
  CategoryGroup,
  applyGroupLimits,
  DEFAULT_GROUP_LIMITS,
  type GroupLimits,
  hotFoodGroups,
  parseCategoryGroups,
} from './category-groups';

/** The suggestion whose groups also answer "что-нибудь горячее" typed by the guest (spec 027). */
const HOT_FOOD_CODE = 'hot_food';
const PICKING_INTENTS = new Set(['product_recommendation', 'product_filter']);
import { ResponseValidatorService } from './response-validator.service';
import { FallbackService } from './fallback.service';
import { allergyRefusal, isAllergyRequest, withAllergyNotice } from './allergy-policy';
import { withDietNotice } from './diet-policy';
import { excludesGluten, hasSoyPacket } from '../../catalog/ingredient-exclusions';
import { shortComposition } from './answer-polish';
import { complaintReply } from './guest-request';
import { InfoAnswerService } from './info-answer.service';
import { normalizeMessage } from './normalize-message';
import {
  SuggestionAnswerCacheService,
  type SuggestionCacheKey,
} from './suggestion-answer-cache.service';
import {
  LLM_PROVIDER_TOKEN,
  LLMProvider,
  IntentResult,
  type CandidateNutrition,
  type ProductCandidate,
} from '../providers/llm.provider.interface';
import {
  NutritionReferenceService,
  type NutritionDocumentInfo,
  type NutritionMatch,
} from '../../nutrition/services/nutrition-reference.service';
import {
  checkNutritionNumbers,
  isCaloriePicking,
  isNutritionQuestion,
  nutritionTargets,
  nutritionTemplate,
  toCandidateNutrition,
  withNutritionNotice,
} from './nutrition-question';
import { eq, and, count, inArray } from 'drizzle-orm';
import { groupCards, type CardGroup } from './card-groups';
import { AdminRulesService } from '../../admin-config/services/admin-rules.service';
import { randomUUID } from 'crypto';

const DEFAULT_SUPPORT_PHONE = '8 (800) 707-55-50';

/** Figures looked up for a nutrition question (spec 024). */
interface NutritionContext {
  doc: NutritionDocumentInfo | null;
  /** In lookup order: dishes the guest named first. */
  targets: ProductCandidate[];
  matches: NutritionMatch[];
  byId: Map<string, CandidateNutrition>;
}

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
  /** Cards split by menu section, in menu order; filled at the end of `handle()`. */
  groups?: CardGroup[];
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
    @Optional() private readonly nutrition?: NutritionReferenceService,
    @Optional() private readonly adminRules?: AdminRulesService,
  ) {}

  /** Limits of a grouped suggestion's answer from «Правила ответов» (spec 029). */
  private async groupLimitsFor(rn: string, target: string): Promise<GroupLimits> {
    return this.adminRules
      ? this.adminRules.getGroupLimits(rn, target)
      : { ...DEFAULT_GROUP_LIMITS };
  }

  async handle(request: AssistantRequest): Promise<AssistantResponse & { groups: CardGroup[] }> {
    const answer = await this.answer(request);
    return { ...answer, groups: await this.groupsFor(answer.cards, request) };
  }

  /**
   * Cards by menu section (`groups`): one place for every path — model, suggestion cache,
   * fallback. A failed lookup puts every card into one group rather than failing the answer.
   */
  private async groupsFor(
    cards: AssistantResponse['cards'],
    request: AssistantRequest,
  ): Promise<CardGroup[]> {
    const ids = cards.map((c) => c.product_id);
    if (!ids.length) return [];
    try {
      const sections = await this.db
        .select({
          product_id: products.id,
          category_id: products.categoryId,
          category_name: products.categoryName,
        })
        .from(products)
        .where(inArray(products.id, ids));

      // The whole directory of the network (a few dozen rows): products may point at a
      // subcategory id it lacks, then only the section name links them back.
      const menu = await this.db
        .select({
          category_id: categories.categoryId,
          slug: categories.slug,
          name: categories.name,
          order_index: categories.orderIndex,
        })
        .from(categories)
        .where(
          and(
            eq(categories.rn, request.rn),
            eq(categories.target, request.target),
            eq(categories.isActive, true),
            eq(categories.isDefault, false),
          ),
        );

      return groupCards(ids, sections, menu);
    } catch (err) {
      this.logger.warn(`Failed to group cards by category: ${err}`);
      return groupCards(ids, [], []);
    }
  }

  private async answer(request: AssistantRequest): Promise<AssistantResponse> {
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
    let categoryGroups: CategoryGroup[] = [];
    /** What the model reads as the guest's request; see where groups are read. */
    let presetRequest: string | undefined;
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
        categoryGroups = parseCategoryGroups(suggestionResult.payload);
        // The search words ("суп вок закуски", "роллы с креветкой tempura") read to the model as
        // dishes the guest insisted on, so it drops everything else; the title is what the guest
        // actually pressed (spec 027).
        presetRequest = presetTitle(suggestionResult.title);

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
      // 2d. "Добавь что-нибудь горячее" typed, not pressed: same groups as the suggestion, minus the
      // ones the guest refused. Without this the model maps "горячее" to the section whose slug
      // reads "горячие блюда" — soups and salads only (spec 027, US4).
      if (
        !request.suggestionId &&
        request.userMessage &&
        PICKING_INTENTS.has(intentResult.intent)
      ) {
        const hot = await this.hotFoodPreset(request.rn, request.br, request.target);
        const picked = hot && hotFoodGroups(request.userMessage, hot.groups);
        if (picked && !picked.length) {
          const resp = this.fallback.forSuggestionEmpty({
            reply_text: 'Кроме того, от чего вы отказались, горячего в меню нет.',
            quick_replies: ['Показать роллы', 'Показать сеты'],
          });
          await this.logRequest(
            requestId,
            request,
            intentResult,
            [],
            [],
            'empty_result',
            Date.now() - start,
            true,
            resp.reply_text,
          );
          return this.buildResponse(requestId, resp);
        }
        if (picked) {
          categoryGroups = picked;
          retrievalQuery = hot.retrievalQuery;
          intentResult = { ...intentResult, slots: { ...intentResult.slots, category: undefined } };
        }
      }

      const slots = intentResult.slots;
      const isAllergy = isAllergyRequest(request.userMessage, slots);

      // A grouped suggestion answers with several sections, several dishes each (spec 029).
      const groupLimits = categoryGroups.length
        ? await this.groupLimitsFor(request.rn, request.target)
        : undefined;

      // 3. Build shortlist
      const { candidates: shortlist, categoryLabel } = await this.shortlistBuilder.buildWithContext(
        intentResult,
        request.rn,
        request.br,
        request.target,
        retrievalQuery,
        request.userMessage,
        categoryGroups,
        groupLimits,
      );

      // The fixed allergy and diet wording shows each dish's composition instead of one phrase.
      const compositions = new Map(
        shortlist.map((c) => [c.product_id, shortComposition(c.ingredients)] as const),
      );
      const soyPackets = new Set(
        shortlist.filter((c) => hasSoyPacket(c.ingredients)).map((c) => c.product_id),
      );
      const withNotices = (answer: AssistantResponse) =>
        withDietNotice(
          isAllergy ? withAllergyNotice(answer, slots, compositions, soyPackets) : answer,
          slots,
          { isAllergy, compositions },
        );

      if (shortlist.length === 0) {
        const resp = request.suggestionId
          ? this.fallback.forSuggestionEmpty(fallbackPayload)
          : this.fallback.forEmptyResult(intentResult.slots, categoryLabel);
        const built = this.buildResponse(requestId, resp);
        // Gluten: never "снять ограничения", only the allergy wording (spec 026, FR-011).
        const gluten = isAllergy && excludesGluten(slots.excluded_ingredients);
        const answer = (slots.diet && !isAllergy) || gluten ? withNotices(built) : built;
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
      const phone = this.config.get<string>('SUPPORT_PHONE') ?? DEFAULT_SUPPORT_PHONE;

      // 3a. Calories, macros, weight or composition of a dish: figures come from the network's
      // reference document, then the product card (spec 024). Picking light dishes stays on the
      // catalogue (FR-013) and allergy wording stays untouched (FR-011).
      const nutrition =
        !isAllergy && !slots.calories_max && slots.sort !== 'calories'
          ? await this.lookupNutrition(request, intentResult, shortlist)
          : null;
      const candidates = nutrition
        ? shortlist.map((c) => {
            const figures = nutrition.byId.get(c.product_id);
            return figures ? { ...c, nutrition: figures } : c;
          })
        : shortlist;
      const nutritionLog = (guard: boolean) =>
        nutrition ? { llmResponse: { nutrition: this.nutritionLog(nutrition, guard) } } : {};

      // 4. LLM rerank
      let llmResult;
      // With groups the answer holds up to sections × dishes; the model picks two per section and
      // the code fills the rest from the shortlist, which keeps its answer short (spec 029, R1).
      const maxCards = groupLimits
        ? groupLimits.maxGroups * groupLimits.perGroup
        : (this.config.get<number>('MAX_CARDS_IN_RESPONSE') ?? 5);
      const modelCards = groupLimits ? Math.min(maxCards, groupLimits.maxGroups * 2) : maxCards;
      const llmTimeout = this.config.get<number>('LLM_TIMEOUT_MS') ?? 6000;

      try {
        llmResult = await Promise.race([
          this.llmProvider.rerankAndAnswer({
            user_request: request.userMessage ?? presetRequest ?? retrievalQuery ?? '',
            constraints:
              request.suggestionId && !request.userMessage
                ? withoutPresetBudget(intentResult.slots)
                : intentResult.slots,
            candidates,
            max_cards: modelCards,
            ...(groupLimits ? { group_limits: groupLimits } : {}),
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('LLM timeout')), llmTimeout),
          ),
        ]);
      } catch (err) {
        this.logger.warn(`LLM failed: ${err}. Using fallback.`);
        const built = this.buildResponse(requestId, this.fallback.forLLMTimeout(shortlist));
        const answer = nutrition
          ? this.withNutrition(
              { ...built, reply_text: this.nutritionText(nutrition, [], phone) },
              nutrition,
              [],
              phone,
            )
          : withNotices(built);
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
          nutritionLog(false),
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

      // Gluten: the catalogue filter already decided what fits and the wording is ours, so a model
      // that holds back ("не могу подтвердить") only empties the answer (spec 026, SC-002).
      if (isAllergy && excludesGluten(slots.excluded_ingredients)) {
        const topped = topUpSelection(validationResult.sanitized.selected, shortlist, maxCards);
        validationResult.sanitized.selected = topped;
        if (topped.length) validationResult.valid = true;
      }

      // A grouped suggestion: sections and dishes per section brought to the limits (spec 029).
      if (groupLimits) {
        validationResult.sanitized.selected = applyGroupLimits(
          validationResult.sanitized.selected,
          shortlist,
          groupLimits,
        );
      }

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

      // FR-007: a figure the model was not given means the template answers instead.
      const guard =
        !!nutrition && !checkNutritionNumbers(sanitized.reply_text, [...nutrition.byId.values()]);
      const replyText = guard
        ? this.nutritionText(nutrition!, selectedIds, phone)
        : sanitized.reply_text;

      const composed = withNotices({
        request_id: requestId,
        reply_text: replyText,
        cards,
        quick_replies: sanitized.quick_replies ?? [],
        actions: cards.length ? showProducts(cards) : [],
        need_clarification: sanitized.need_clarification ?? false,
        clarification_question: sanitized.clarification_question ?? null,
      });
      const answer = nutrition
        ? this.withNutrition(composed, nutrition, selectedIds, phone)
        : composed;

      // 7. Log
      await this.logRequest(
        requestId,
        request,
        intentResult,
        shortlistIds,
        selectedIds,
        guard ? 'nutrition_guard' : validationResult.valid ? 'valid' : 'partially_valid',
        Date.now() - start,
        false,
        answer.reply_text,
        nutritionLog(guard),
      );
      // Reference figures change with an import: such answers are not cached.
      if (answer.cards.length && !nutrition) await remember(answer);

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

  /** Null when the question is not about nutrition or the reference service is absent. */
  private async lookupNutrition(
    request: AssistantRequest,
    intentResult: IntentResult,
    shortlist: ProductCandidate[],
  ): Promise<NutritionContext | null> {
    if (!this.nutrition) return null;
    const question = request.userMessage ?? '';
    if (!isNutritionQuestion(question, intentResult.intent)) return null;
    const mentions = intentResult.slots.product_mentions ?? [];
    if (isCaloriePicking(question) && !mentions.length) return null;

    const targets = nutritionTargets(shortlist, intentResult.slots.product_mentions);
    const [doc, matches] = await Promise.all([
      this.nutrition.document(request.rn),
      this.nutrition.lookup({
        rn: request.rn,
        br: request.br,
        question,
        candidates: targets.map((c) => ({
          product_id: c.product_id,
          name: c.name,
          kcal: c.calories,
          protein: c.protein,
          fat: c.fat,
          carbs: c.carbs,
          weight: c.weight,
        })),
      }),
    ]);

    const byId = new Map<string, CandidateNutrition>();
    for (const match of matches) {
      const figures = toCandidateNutrition(match, question);
      if (figures) byId.set(match.productId, figures);
    }
    return { doc, targets, matches, byId };
  }

  /** Matches the answer speaks about: selected dishes that were looked up, else all of them. */
  private relevantMatches(ctx: NutritionContext, selectedIds: string[]): NutritionMatch[] {
    const selected = ctx.matches.filter((m) => selectedIds.includes(m.productId));
    return selected.length ? selected : ctx.matches;
  }

  /** Deterministic text for a late model or a failed number check. */
  private nutritionText(ctx: NutritionContext, selectedIds: string[], phone: string): string {
    const order = this.relevantMatches(ctx, selectedIds).map((m) => m.productId);
    const entries = order
      .map((id) => ctx.targets.find((c) => c.product_id === id))
      .filter((c): c is ProductCandidate => !!c)
      .map((c) => ({ name: c.name, nutrition: ctx.byId.get(c.product_id) }));
    return nutritionTemplate(entries, phone);
  }

  private withNutrition(
    answer: AssistantResponse,
    ctx: NutritionContext,
    selectedIds: string[],
    phone: string,
  ): AssistantResponse {
    return withNutritionNotice(answer, {
      matches: this.relevantMatches(ctx, selectedIds),
      doc: ctx.doc,
      phone,
    });
  }

  private nutritionLog(ctx: NutritionContext, guard: boolean) {
    return {
      document_id: ctx.doc?.id ?? null,
      document_date: ctx.doc?.date ?? null,
      items: ctx.matches.map((m) => ({
        product_id: m.productId,
        source: m.source,
        item_ids: m.items.map((i) => i.id),
      })),
      guard,
    };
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

  /** Groups and search words of the network's hot-food suggestion; null if it has none. */
  private async hotFoodPreset(rn: string, br: string, target: string) {
    try {
      const [row] = await this.db
        .select({ id: assistantSuggestions.id })
        .from(assistantSuggestions)
        .where(
          and(
            eq(assistantSuggestions.rn, rn),
            eq(assistantSuggestions.code, HOT_FOOD_CODE),
            eq(assistantSuggestions.target, target),
          ),
        )
        .limit(1);
      const suggestion = row && (await this.loadSuggestion(row.id, rn, br, target));
      if (!suggestion) return null;
      const groups = parseCategoryGroups(suggestion.payload);
      if (!groups.length) return null;
      return { groups, retrievalQuery: (suggestion.payload as any).retrieval_query as string };
    } catch (err) {
      this.logger.warn(`Hot-food suggestion lookup failed: ${err}`);
      return null;
    }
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

/** "🍲 Добавь что-нибудь горячее" → "Добавь что-нибудь горячее". */
/**
 * A suggestion's budget was set by whoever wrote it, not by the guest, yet the model quoted it
 * ("до 700 ₽"); the search has already applied it. The head count stays: without it "Обед в офис"
 * got a one-person set and onigiri (ADR-043).
 */
export function withoutPresetBudget<T extends { budget_max?: unknown }>(
  slots: T,
): Omit<T, 'budget_max'> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { budget_max, ...rest } = slots;
  return rest;
}

export function presetTitle(title: string | null | undefined): string | undefined {
  const text = (title ?? '')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text || undefined;
}

/** Fewest dishes a gluten-free answer shows when the shortlist has them (spec 026, SC-002). */
const GLUTEN_MIN_CARDS = 4;

/** The model's picks first, then the next dishes of the filtered shortlist. */
function topUpSelection<T extends { product_id: string; reason: string }>(
  selected: T[],
  shortlist: Array<{ product_id: string }>,
  maxCards: number,
): Array<T | { product_id: string; reason: string }> {
  const want = Math.min(GLUTEN_MIN_CARDS, maxCards, shortlist.length);
  if (selected.length >= want) return selected;
  const taken = new Set(selected.map((s) => s.product_id));
  const extra = shortlist
    .filter((c) => !taken.has(c.product_id))
    .slice(0, want - selected.length)
    .map((c) => ({ product_id: c.product_id, reason: 'подходит по указанному составу' }));
  return [...selected, ...extra];
}
