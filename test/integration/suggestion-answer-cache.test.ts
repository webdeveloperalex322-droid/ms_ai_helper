import { describe, it, expect, vi } from 'vitest';
import { AssistantOrchestratorService } from '@/modules/assistant/services/assistant-orchestrator.service';
import { FallbackService } from '@/modules/assistant/services/fallback.service';
import { SuggestionAnswerCacheService } from '@/modules/assistant/services/suggestion-answer-cache.service';
import {
  aiLogs,
  assistantSuggestions,
  categories,
  cities,
  cityProducts,
  products,
  suggestionAnswerCache,
} from '@/database/schema';

const REQUEST = { rn: 'rn', br: 'br', target: 'WEB', suggestionId: 'sug-1' };

interface Options {
  intent?: string;
  slots?: Record<string, any>;
  infoKind?: string;
  ttl?: number;
  cacheDown?: boolean;
}

/** Orchestrator and cache over one in-memory table; `state` is what the fingerprint query sees. */
function build(opts: Options = {}) {
  const world = {
    state: 'v1',
    price: '269',
    productExists: true,
    llmFails: false,
    selected: [{ product_id: 'p1', reason: 'с лососем' }],
    row: null as any,
    logs: [] as any[],
  };
  const suggestion = {
    id: 'sug-1',
    enabled: true,
    target: 'WEB',
    allowedBr: null,
    activeFrom: null,
    activeTo: null,
    payload: {
      intent: opts.intent ?? 'product_recommendation',
      slots: opts.slots ?? {},
      retrieval_query: 'роллы с лососем',
    },
    fallbackPayload: null,
  };

  const rowsFor = async (table: unknown, fields?: Record<string, unknown>): Promise<any[]> => {
    if (table === cities) return [{ isActive: true }];
    if (table === assistantSuggestions) return [suggestion];
    if (table === suggestionAnswerCache) return world.row ? [world.row] : [];
    if (table === products && fields && 'category_name' in fields) {
      return [{ product_id: 'p1', category_id: 'SUB-ROLL', category_name: 'Роллы' }];
    }
    if (table === categories) {
      return [{ category_id: 'CAT-ROLL', slug: 'rolly', name: 'Роллы', order_index: 2 }];
    }
    if (table === cityProducts) {
      return world.productExists
        ? [
            {
              products: { id: 'p1', name: 'Филадельфия', imageUrl: null },
              city_products: { price: world.price, currency: 'RUB' },
            },
          ]
        : [];
    }
    return [{ total: 5 }];
  };
  const chain = (table: unknown, fields?: Record<string, unknown>): any => {
    const c: any = {
      innerJoin: () => c,
      where: () => c,
      limit: () => rowsFor(table, fields),
      then: (ok: any, no: any) => rowsFor(table, fields).then(ok, no),
    };
    return c;
  };
  const db = {
    select: (fields?: Record<string, unknown>) => ({
      from: (table: unknown) => chain(table, fields),
    }),
    execute: async () => {
      if (opts.cacheDown) throw new Error('db down');
      return { rows: [{ data: world.state }] };
    },
    insert: (table: unknown) => ({
      values: (row: any) => {
        if (table === aiLogs) {
          world.logs.push(row);
          return Promise.resolve();
        }
        return { onConflictDoUpdate: async () => void (world.row = row) };
      },
    }),
  };

  const config = {
    get: (name: string) => (name === 'SUGGESTION_ANSWER_CACHE_TTL_HOURS' ? opts.ttl : undefined),
  } as any;
  const cache = new SuggestionAnswerCacheService(db as any, config);
  // The stand-in ignores `where`, so the fingerprint condition is applied here.
  const read = cache.get.bind(cache);
  vi.spyOn(cache, 'get').mockImplementation(async (key, fingerprint) =>
    world.row?.fingerprint === fingerprint ? read(key, fingerprint) : null,
  );

  const rerank = vi.fn(async () => {
    if (world.llmFails) throw new Error('down');
    return {
      selected: world.selected,
      reply_text: 'Попробуйте Филадельфию.',
      quick_replies: ['Ещё'],
    };
  });
  const answerInfo = vi.fn(async () => ({
    kind: opts.infoKind ?? 'answer',
    reply_text: 'Доставка бесплатная.',
    quick_replies: [],
    actions: [{ type: 'open_url', url: 'https://x/delivery', title: 'Доставка' }],
    sources: ['https://x/delivery'],
  }));
  const parser = {
    parse: vi.fn(async () => ({ intent: 'product_recommendation', slots: {} })),
    parseFromPayload: (p: any) => ({ intent: p.intent, slots: p.slots }),
  };

  const orchestrator = new AssistantOrchestratorService(
    db as any,
    { rerankAndAnswer: rerank } as any,
    parser as any,
    { buildWithContext: async () => ({ candidates: [{ product_id: 'p1', name: 'Ф' }] }) } as any,
    { validate: async (r: any) => ({ valid: true, sanitized: r, errors: [] }) } as any,
    new FallbackService(),
    config,
    { prefetch: vi.fn(), answer: answerInfo } as any,
    cache,
  );
  const click = (extra = {}) => orchestrator.handle({ ...REQUEST, ...extra });
  return { world, click, rerank, answerInfo, orchestrator };
}

describe('suggestion answer cache', () => {
  it('answers the second click without the model', async () => {
    const { click, rerank, world } = build();

    const first = await click();
    const second = await click();

    expect(rerank).toHaveBeenCalledTimes(1);
    expect({ ...second, request_id: '' }).toEqual({ ...first, request_id: '' });
    expect(second.request_id).not.toBe(first.request_id);
    expect(world.logs.map((l) => l.cacheHit)).toEqual([false, true]);
    expect(world.logs[1]).toMatchObject({
      replyText: 'Попробуйте Филадельфию.',
      selectedProductIds: ['p1'],
      fallbackUsed: false,
    });
  });

  it('splits the cards by menu section, also in an answer from the cache', async () => {
    const { click } = build();
    const expected = [{ category_id: 'CAT-ROLL', name: 'Роллы', product_ids: ['p1'] }];

    expect((await click()).groups).toEqual(expected);
    expect((await click()).groups).toEqual(expected);
  });

  it('gives no groups to an answer without cards', async () => {
    const { click, world } = build();
    world.selected = [];
    expect((await click()).groups).toEqual([]);
  });

  it('stores no price and reads it from the catalogue', async () => {
    const { click, world } = build();
    await click();
    expect(JSON.stringify(world.row.answer)).not.toContain('269');

    world.price = '299';
    expect((await click()).cards[0].price).toBe(299);
  });

  it('asks the model again when the data behind the answer changed', async () => {
    const { click, rerank, world } = build();
    await click();
    world.state = 'v2';
    await click();
    await click();
    expect(rerank).toHaveBeenCalledTimes(2);
  });

  it('asks the model again when a dish is gone', async () => {
    const { click, rerank, world } = build();
    await click();
    world.productExists = false;
    await click();
    expect(rerank).toHaveBeenCalledTimes(2);
  });

  it('does not keep a fallback answer', async () => {
    const { click, rerank, world } = build();
    world.llmFails = true;
    await click();
    expect(world.row).toBeNull();

    world.llmFails = false;
    await click();
    expect(rerank).toHaveBeenCalledTimes(2);
  });

  it('does not keep a product answer without cards', async () => {
    const { click, world } = build();
    world.selected = [];
    await click();
    expect(world.row).toBeNull();
  });

  it('keeps a service answer with its link', async () => {
    const { click, answerInfo } = build({ intent: 'info_question' });
    const first = await click();
    const second = await click();
    expect(answerInfo).toHaveBeenCalledTimes(1);
    expect(second.actions).toEqual(first.actions);
  });

  it.each(['not_found', 'timeout', 'empty'])('does not keep a service answer: %s', async (kind) => {
    const { click, world } = build({ intent: 'info_question', infoKind: kind });
    await click();
    expect(world.row).toBeNull();
  });

  it('never keeps an allergy answer', async () => {
    const { click, rerank, world } = build({
      slots: { allergy_risk: true, excluded_ingredients: ['рыба'] },
    });
    await click();
    await click();
    expect(rerank).toHaveBeenCalledTimes(2);
    expect(world.row).toBeNull();
  });

  it('is not used when the guest added words of their own', async () => {
    const { click, rerank, world } = build();
    await click({ userMessage: 'без огурца' });
    await click({ userMessage: 'без огурца' });
    expect(rerank).toHaveBeenCalledTimes(2);
    expect(world.row).toBeNull();
  });

  it('is off when the lifetime is zero', async () => {
    const { click, rerank } = build({ ttl: 0 });
    await click();
    await click();
    expect(rerank).toHaveBeenCalledTimes(2);
  });

  it('still answers when the cache is down', async () => {
    const { click } = build({ cacheDown: true });
    expect((await click()).reply_text).toBe('Попробуйте Филадельфию.');
  });

  it('logs the reply and the normalized question', async () => {
    const { orchestrator, world } = build();
    await orchestrator.handle({
      rn: 'rn',
      br: 'br',
      target: 'WEB',
      userMessage: ' Что с  лососем?',
    });
    expect(world.logs[0]).toMatchObject({
      userMessage: ' Что с  лососем?',
      normalizedMessage: 'что с лососем',
      replyText: 'Попробуйте Филадельфию.',
      cacheHit: false,
    });
  });
});
