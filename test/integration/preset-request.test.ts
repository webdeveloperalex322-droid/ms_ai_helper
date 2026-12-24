import { describe, it, expect, vi } from 'vitest';
import { AssistantOrchestratorService } from '@/modules/assistant/services/assistant-orchestrator.service';
import { FallbackService } from '@/modules/assistant/services/fallback.service';
import { cities, cityProducts } from '@/database/schema';

const ROLL = { product_id: 'p1', name: 'Ролл Лава с креветкой', price: 389, currency: 'RUB' };

/** A suggestion without groups: the model must read its title, not its search words. */
function build(payload: Record<string, any>, title: string) {
  const rowsFor = async (table: unknown) => {
    if (table === cities) return [{ isActive: true }];
    if (table === cityProducts) {
      return [
        {
          products: { id: ROLL.product_id, name: ROLL.name, imageUrl: null },
          city_products: { price: String(ROLL.price), currency: 'RUB' },
        },
      ];
    }
    return [{ total: 5 }];
  };
  const chain = (table: unknown): any => {
    const c: any = {
      innerJoin: () => c,
      where: () => c,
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
    selected: [{ product_id: ROLL.product_id, reason: 'лава соус' }],
    reply_text: 'Вот роллы с креветкой.',
    quick_replies: [],
  };
  const rerankAndAnswer = vi.fn(async () => llmResult);
  const intentParser = {
    parseFromPayload: (p: any) => ({
      intent: p.intent,
      slots: p.slots,
      need_clarification: false,
      clarification_question: null,
      confidence: 1,
    }),
  };

  const orchestrator = new AssistantOrchestratorService(
    db as any,
    { rerankAndAnswer } as any,
    intentParser as any,
    { buildWithContext: vi.fn(async () => ({ candidates: [ROLL] })) } as any,
    { validate: vi.fn(async () => ({ valid: true, sanitized: llmResult, errors: [] })) } as any,
    new FallbackService(),
    { get: () => undefined } as any,
    { prefetch: vi.fn() } as any,
    { fingerprint: async () => null } as any,
  );
  (orchestrator as any).loadSuggestion = vi.fn(async () => ({
    id: 's1',
    title,
    payload,
    fallbackPayload: null,
  }));

  const press = () =>
    orchestrator.handle({ rn: 'rn', br: 'br', target: 'WEB', suggestionId: 's1' } as any);
  return { press, rerankAndAnswer };
}

describe('suggestion pressed: what the model reads as the request', () => {
  it('gets the button title, not the search words', async () => {
    const { press, rerankAndAnswer } = build(
      {
        intent: 'product_recommendation',
        slots: { category: 'roll', preferred_ingredients: ['креветка'] },
        retrieval_query: 'роллы с креветкой tempura',
      },
      '🍤 Роллы с креветкой',
    );
    await press();
    expect((rerankAndAnswer.mock.calls[0] as any)[0].user_request).toBe('Роллы с креветкой');
  });

  it('hides the preset budget from the model but keeps the head count', async () => {
    const { press, rerankAndAnswer } = build(
      {
        intent: 'product_recommendation',
        slots: { category: 'set', people_count: 6, budget_max: 700, spicy: false },
        retrieval_query: 'большой сет на компанию',
      },
      '🎉 На большую компанию',
    );
    await press();
    expect((rerankAndAnswer.mock.calls[0] as any)[0].constraints).toEqual({
      category: 'set',
      people_count: 6,
      spicy: false,
    });
  });

  it('falls back to the search words when the title is only an emoji', async () => {
    const { press, rerankAndAnswer } = build(
      { intent: 'product_recommendation', slots: {}, retrieval_query: 'роллы с лососем' },
      '🍣',
    );
    await press();
    expect((rerankAndAnswer.mock.calls[0] as any)[0].user_request).toBe('роллы с лососем');
  });
});
