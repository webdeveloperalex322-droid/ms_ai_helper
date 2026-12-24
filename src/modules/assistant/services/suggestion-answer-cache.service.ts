import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { and, eq, sql, type SQL } from 'drizzle-orm';
import { buildKnowledgeAnswerMessages, buildRerankMessages } from '../../../common/llm/llm-prompts';
import { DATABASE_TOKEN, DrizzleDB } from '../../../database/database.module';
import { DEFAULT_GROUP_LIMITS } from './category-groups';
import {
  suggestionAnswerCache,
  type AssistantSuggestion,
  type CachedSuggestionAnswer,
} from '../../../database/schema';

export interface SuggestionCacheKey {
  rn: string;
  br: string;
  target: string;
  suggestionId: string;
}

const DEFAULT_TTL_HOURS = 24;

/** Settings that change what the model answers. */
const ANSWER_SETTINGS = [
  'LLM_PROVIDER',
  'LLM_GATEWAY',
  'LLM_MODEL',
  'LLM_REASONING_EFFORT',
  'EMBEDDING_PROVIDER',
  'EMBEDDING_MODEL',
  'MAX_CARDS_IN_RESPONSE',
  'MAX_CANDIDATES_FOR_LLM',
];

const sha256 = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

/** Taken from the prompts themselves, so editing one cannot leave old answers in use. */
const PROMPT_VERSION = sha256([
  buildRerankMessages({ user_request: '', constraints: {}, candidates: [] }),
  // The group rule appears only with grouped candidates; with the default limits it also covers
  // a change of those defaults (spec 029, FR-013), as long as no row of «Правила ответов» sets them.
  buildRerankMessages({
    user_request: '',
    constraints: {},
    candidates: [{ product_id: '', name: '', price: 0, currency: 'RUB', group: 'g' }],
    group_limits: DEFAULT_GROUP_LIMITS,
  }),
  buildKnowledgeAnswerMessages({ question: '', passages: [] }),
]);

/**
 * Answers to suggestions, reused until the data behind them changes (spec 020).
 *
 * Nothing invalidates the cache explicitly: imports run in other processes and AdminJS writes to
 * the tables directly. Instead the data is hashed on every read and compared with the stored hash.
 * No method throws: without the cache the guest gets an ordinary answer.
 */
@Injectable()
export class SuggestionAnswerCacheService {
  private readonly logger = new Logger(SuggestionAnswerCacheService.name);

  constructor(
    @Inject(DATABASE_TOKEN) private readonly db: DrizzleDB,
    private readonly config: ConfigService,
  ) {}

  /**
   * Hash of everything the answer depends on, or null when it must not be cached. Take it before
   * generating: if the data changes meanwhile, the stored answer is stale from the start.
   */
  async fingerprint(
    key: SuggestionCacheKey,
    // The title is what the model reads as the guest's request, so renaming one changes the answer.
    suggestion: Pick<AssistantSuggestion, 'payload'> & { title?: string | null },
  ): Promise<string | null> {
    if (this.ttlHours() <= 0) return null;

    try {
      const source =
        suggestion.payload.intent === 'info_question'
          ? this.knowledgeState(key)
          : this.catalogState(key);
      const result = await this.db.execute(
        sql`select ${source} as data, ${this.rulesState(key)} as rules`,
      );
      return sha256([
        PROMPT_VERSION,
        ANSWER_SETTINGS.map((name) => this.config.get(name) ?? null),
        suggestion.payload,
        suggestion.title ?? null,
        result.rows[0],
      ]);
    } catch (err) {
      this.logger.warn(`Suggestion cache fingerprint failed: ${err}`);
      return null;
    }
  }

  async get(key: SuggestionCacheKey, fingerprint: string): Promise<CachedSuggestionAnswer | null> {
    try {
      const [row] = await this.db
        .select({ answer: suggestionAnswerCache.answer })
        .from(suggestionAnswerCache)
        .where(
          and(
            eq(suggestionAnswerCache.rn, key.rn),
            eq(suggestionAnswerCache.br, key.br),
            eq(suggestionAnswerCache.target, key.target),
            eq(suggestionAnswerCache.suggestionId, key.suggestionId),
            eq(suggestionAnswerCache.fingerprint, fingerprint),
            sql`${suggestionAnswerCache.createdAt} > now() - ${this.ttlHours()}::float8 * interval '1 hour'`,
          ),
        )
        .limit(1);
      return row?.answer ?? null;
    } catch (err) {
      this.logger.warn(`Suggestion cache read failed: ${err}`);
      return null;
    }
  }

  async put(
    key: SuggestionCacheKey,
    fingerprint: string,
    answer: CachedSuggestionAnswer,
  ): Promise<void> {
    try {
      await this.db
        .insert(suggestionAnswerCache)
        .values({ ...key, fingerprint, answer })
        .onConflictDoUpdate({
          target: [
            suggestionAnswerCache.rn,
            suggestionAnswerCache.br,
            suggestionAnswerCache.target,
            suggestionAnswerCache.suggestionId,
          ],
          set: { fingerprint, answer, createdAt: sql`now()` },
        });
    } catch (err) {
      this.logger.warn(`Suggestion cache write failed: ${err}`);
    }
  }

  private ttlHours(): number {
    return this.config.get<number>('SUGGESTION_ANSWER_CACHE_TTL_HOURS') ?? DEFAULT_TTL_HOURS;
  }

  private rulesState({ rn, target }: SuggestionCacheKey): SQL {
    return sql`(
      select md5(string_agg(row(r.br, r.tone, r.max_cards_in_response, r.banned_phrases,
        r.fallback_templates, r.min_answer_groups, r.max_answer_groups,
        r.max_cards_per_group)::text, '' order by r.id))
      from admin_rules r where r.rn = ${rn} and r.target = ${target})`;
  }

  private catalogState({ rn, br, target }: SuggestionCacheKey): SQL {
    return sql`jsonb_build_array(
      (select md5(string_agg(md5(row(p.id, p.name, p.category_id, p.category_name, p.description,
          p.ingredients, p.allergens, p.tags, p.weight, p.pieces, p.calories, p.is_active,
          p.attributes, cp.price, cp.currency, cp.is_available, cp.is_valid)::text), ''
          order by cp.id))
        from city_products cp join products p on p.id = cp.product_id
        where cp.rn = ${rn} and cp.br = ${br} and cp.target = ${target}),
      (select md5(string_agg(row(c.category_id, c.slug, c.name, c.is_active)::text, ''
          order by c.id))
        from categories c where c.rn = ${rn} and c.target = ${target}),
      (select md5(string_agg(pc.content_hash || pc.embedding_status, '' order by pc.id))
        from product_chunks pc
        where pc.rn = ${rn} and pc.br = ${br} and pc.target = ${target}))`;
  }

  private knowledgeState({ rn, br }: SuggestionCacheKey): SQL {
    return sql`jsonb_build_array(
      (select md5(string_agg(row(sp.url, sp.title, sp.content_hash, sp.is_active)::text, ''
          order by sp.id))
        from site_pages sp where sp.rn = ${rn} and sp.br = ${br}),
      (select md5(string_agg(sc.content_hash || sc.embedding_status, '' order by sc.id))
        from site_page_chunks sc where sc.rn = ${rn} and sc.br = ${br}))`;
  }
}
