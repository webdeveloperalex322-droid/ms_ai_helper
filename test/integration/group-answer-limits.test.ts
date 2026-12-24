import { describe, it, expect, vi } from 'vitest';
import { AssistantOrchestratorService } from '@/modules/assistant/services/assistant-orchestrator.service';
import { FallbackService } from '@/modules/assistant/services/fallback.service';
import { cities, cityProducts } from '@/database/schema';

/** Spec 029: a suggestion with category groups answers with 4–5 sections, up to N dishes each. */

const GROUPS = ['роллы', 'сеты', 'ВОК', 'супы', 'закуски', 'пицца'];
// Interleaved like the real shortlist: one dish of every group in turn, 7 per group.
const SHORTLIST = Array.from({ length: 7 }, (_, i) =>
  GROUPS.map((group, g) => ({
    product_id: `g${g}-${i}`,
    name: `${group} ${i}`,
    price: 300,
    currency: 'RUB',
    group,
  })),
).flat();

function build(opts: {
  categoryGroups: boolean;
  picks: string[];
  limits?: { minGroups: number; maxGroups: number; perGroup: number };
}) {
  const rowsFor = async (table: unknown) => {
    if (table === cities) return [{ isActive: true }];
    if (table === cityProducts) {
      return SHORTLIST.map((c) => ({
        products: { id: c.product_id, name: c.name, imageUrl: null },
        city_products: { price: '300', currency: 'RUB' },
      }));
    }
    return [{ total: 5 }];
  };
  const chain = (table: unknown): any => {
    const c: any = {
      innerJoin: () => c,
      leftJoin: () => c,
      where: () => c,
      orderBy: () => c,
      limit: () => rowsFor(table),
      then: (ok: any, no: any) => rowsFor(table).then(ok, no),
    };
    return c;
  };
  const db = {
    select: () => ({ from: (table: unknown) => chain(table) }),
    insert: () => ({ values: async () => undefined }),
  };
  const llmResult = {
    selected: opts.picks.map((product_id) => ({ product_id, reason: 'x' })),
    reply_text: 'Подобрал из разных разделов.',
    quick_replies: [],
  };
  const rerankAndAnswer = vi.fn(async () => llmResult);
  const buildWithContext = vi.fn(async () => ({
    candidates: opts.categoryGroups ? SHORTLIST : SHORTLIST.map(({ group: _g, ...c }) => c),
  }));
  const intentParser = {
    parseFromPayload: (p: any) => ({
      intent: p.intent,
      slots: p.slots,
      need_clarification: false,
      clarification_question: null,
      confidence: 1,
    }),
  };
  const adminRules = {
    getGroupLimits: vi.fn(async () => opts.limits ?? { minGroups: 4, maxGroups: 5, perGroup: 6 }),
  };

  const orchestrator = new AssistantOrchestratorService(
    db as any,
    { rerankAndAnswer } as any,
    intentParser as any,
    { buildWithContext } as any,
    {
      validate: vi.fn(async (_r: unknown, ctx: { maxCards: number }) => ({
        valid: true,
        sanitized: { ...llmResult, selected: llmResult.selected.slice(0, ctx.maxCards) },
        errors: [],
      })),
    } as any,
    new FallbackService(),
    { get: (key: string) => (key === 'MAX_CARDS_IN_RESPONSE' ? 5 : undefined) } as any,
    { prefetch: vi.fn() } as any,
    { fingerprint: async () => null } as any,
    undefined,
    adminRules as any,
  );
  (orchestrator as any).loadSuggestion = vi.fn(async () => ({
    id: 's1',
    title: '💸 Что заказать до 1000 ₽?',
    payload: {
      intent: 'product_recommendation',
      slots: { budget_max: 1000 },
      retrieval_query: 'недорого',
      ...(opts.categoryGroups
        ? { category_groups: GROUPS.map((label) => ({ label, category: label })) }
        : {}),
    },
    fallbackPayload: null,
  }));

  // What reaches the cards: the mock db cannot tell products apart by id.
  const buildCards = vi.spyOn(orchestrator as any, 'buildCards');
  const press = async () => {
    await orchestrator.handle({ rn: 'rn', br: 'br', target: 'WEB', suggestionId: 's1' } as any);
    return ((buildCards.mock.calls[0] as any)[0] as Array<{ product_id: string }>).map(
      (s) => s.product_id,
    );
  };
  return { press, rerankAndAnswer, buildWithContext, adminRules };
}

const groupOf = (id: string) => SHORTLIST.find((c) => c.product_id === id)!.group;
const countByGroup = (ids: string[]) =>
  ids.reduce(
    (m, id) => m.set(groupOf(id), (m.get(groupOf(id)) ?? 0) + 1),
    new Map<string, number>(),
  );

describe('grouped suggestion answer limits (spec 029)', () => {
  it('fills the model pick of two sections to 4 sections of up to 6 dishes', async () => {
    const { press, rerankAndAnswer, buildWithContext } = build({
      categoryGroups: true,
      picks: ['g0-0', 'g0-1', 'g2-0'],
    });
    const ids = await press();
    const counts = countByGroup(ids);

    expect(counts.size).toBe(4);
    for (const n of counts.values()) expect(n).toBe(6);
    expect(new Set(ids).size).toBe(ids.length);

    const input = (rerankAndAnswer.mock.calls[0] as any)[0];
    expect(input.max_cards).toBe(10);
    expect(input.group_limits).toEqual({ minGroups: 4, maxGroups: 5, perGroup: 6 });
    expect((buildWithContext.mock.calls[0] as any)[7]).toEqual(input.group_limits);
  });

  it('follows the limits from «Правила ответов»', async () => {
    const { press } = build({
      categoryGroups: true,
      picks: ['g0-0', 'g0-1', 'g0-2', 'g1-0', 'g2-0', 'g3-0', 'g4-0', 'g5-0'],
      limits: { minGroups: 2, maxGroups: 3, perGroup: 2 },
    });
    const counts = countByGroup(await press());
    expect([...counts.keys()]).toEqual(['роллы', 'сеты', 'ВОК']);
    for (const n of counts.values()) expect(n).toBeLessThanOrEqual(2);
  });

  it('leaves a suggestion without groups at five cards', async () => {
    const { press, rerankAndAnswer, adminRules } = build({
      categoryGroups: false,
      picks: SHORTLIST.slice(0, 8).map((c) => c.product_id),
    });
    expect((await press()).length).toBeLessThanOrEqual(5);
    const input = (rerankAndAnswer.mock.calls[0] as any)[0];
    expect(input.max_cards).toBe(5);
    expect(input.group_limits).toBeUndefined();
    expect(adminRules.getGroupLimits).not.toHaveBeenCalled();
  });
});
