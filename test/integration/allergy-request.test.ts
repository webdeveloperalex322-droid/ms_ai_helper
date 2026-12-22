import { describe, it, expect, vi } from 'vitest';
import { AssistantOrchestratorService } from '@/modules/assistant/services/assistant-orchestrator.service';
import { FallbackService } from '@/modules/assistant/services/fallback.service';
import { cities, cityProducts } from '@/database/schema';

const CANDIDATE = { product_id: 'p1', name: 'Ролл Куритос', price: 269, currency: 'RUB' };
const CLAIM = 'Мы подобрали для вас безопасные роллы без рыбы.';

function build(
  slots: Record<string, any>,
  opts: { llmFails?: boolean; candidates?: Record<string, any>[]; selected?: any[] } = {},
) {
  const rowsFor = async (table: unknown) => {
    if (table === cities) return [{ isActive: true }];
    if (table === cityProducts) {
      return [
        {
          products: { id: 'p1', name: 'Ролл Куритос', imageUrl: null },
          city_products: { price: '269', currency: 'RUB' },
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
  const intent = {
    intent: 'product_recommendation',
    slots,
    need_clarification: false,
    clarification_question: null,
    confidence: 0.9,
  };
  const llmResult = {
    selected: opts.selected ?? [{ product_id: 'p1', reason: 'безопасно при аллергии' }],
    reply_text: CLAIM,
    quick_replies: ['Безопасные сеты'],
  };
  const shortlistBuilder = {
    buildWithContext: vi.fn(async () => ({ candidates: opts.candidates ?? [CANDIDATE] })),
  };
  const orchestrator = new AssistantOrchestratorService(
    db as any,
    {
      rerankAndAnswer: vi.fn(async () => {
        if (opts.llmFails) throw new Error('down');
        return llmResult;
      }),
    } as any,
    { parse: vi.fn(async () => intent) } as any,
    shortlistBuilder as any,
    { validate: vi.fn(async () => ({ valid: true, sanitized: llmResult, errors: [] })) } as any,
    new FallbackService(),
    { get: () => undefined } as any,
    { prefetch: vi.fn() } as any,
    { fingerprint: async () => null } as any,
  );
  const ask = (userMessage: string) =>
    orchestrator.handle({ rn: 'rn', br: 'br', target: 'WEB', userMessage });
  return { ask, shortlistBuilder };
}

describe('allergy requests', () => {
  it('replaces every model text with a wording that promises nothing', async () => {
    const { ask } = build({ excluded_ingredients: ['рыба'], allergy_risk: true });

    const response = await ask('У меня аллергия на рыбу, что можно поесть?');

    expect(response.cards).toHaveLength(1);
    expect(JSON.stringify(response)).not.toMatch(/безопасн/i);
    expect(response.reply_text).toContain('рыба');
    expect(response.reply_text).toContain('не гарантия');
    expect(response.reply_text).toContain('ресторан');
  });

  it('adds the same notice when the model is unavailable', async () => {
    const { ask } = build({ excluded_ingredients: ['рыба'] }, { llmFails: true });

    const response = await ask('аллергия на рыбу');

    expect(response.cards).toHaveLength(1);
    expect(response.reply_text).toContain('не гарантия');
  });

  it('asks what the allergy is to instead of guessing', async () => {
    const { ask, shortlistBuilder } = build({ allergy_risk: true });

    const response = await ask('у меня аллергия, что посоветуете');

    expect(response.cards).toEqual([]);
    expect(response.need_clarification).toBe(true);
    expect(shortlistBuilder.buildWithContext).not.toHaveBeenCalled();
  });

  it('suggests nothing for an allergen it cannot recognise in a composition', async () => {
    const { ask, shortlistBuilder } = build({ excluded_ingredients: ['рыба', 'орехи'] });

    const response = await ask('аллергия на рыбу и орехи');

    expect(response.cards).toEqual([]);
    expect(response.reply_text).toContain('орехи');
    expect(response.reply_text).not.toContain('рыба');
    expect(shortlistBuilder.buildWithContext).not.toHaveBeenCalled();
  });

  it('keeps the model text for an ordinary exclusion', async () => {
    const { ask } = build({ excluded_ingredients: ['лук'] });

    const response = await ask('ролл без лука');

    expect(response.reply_text).toBe(CLAIM);
  });
});

describe('gluten requests (spec 026)', () => {
  const gluten = { excluded_ingredients: ['глютен'], allergy_risk: true };

  it('answers with the allergy wording even without the word "аллергия"', async () => {
    const { ask } = build(gluten);

    const response = await ask('Есть что-нибудь без глютена?');

    expect(response.cards).toHaveLength(1);
    expect(response.reply_text).toContain('глютен');
    expect(response.reply_text).toContain('не гарантия');
    expect(response.reply_text).toContain('ресторан');
    expect(JSON.stringify(response)).not.toMatch(/безопасн/i);
  });

  it('picks dishes for a gluten intolerance instead of refusing', async () => {
    const { ask, shortlistBuilder } = build(gluten);

    const response = await ask('непереносимость глютена, что посоветуете?');

    expect(shortlistBuilder.buildWithContext).toHaveBeenCalled();
    expect(response.cards).toHaveLength(1);
  });

  it('never suggests dropping the limits when nothing fits', async () => {
    const { ask } = build(gluten, { candidates: [] });

    const response = await ask('роллы без глютена до 100 рублей');

    expect(response.cards).toEqual([]);
    expect(response.reply_text).not.toMatch(/снять ограничения/);
    expect(response.reply_text).toContain('ресторан');
    expect(response.quick_replies).toEqual([]);
  });

  it('tells about the soy sauce packed with a set', async () => {
    const set = {
      ...CANDIDATE,
      ingredients: ['Ролл Филадельфия (8 шт.).\nСоус соевый(35г) - 2шт'],
    };
    const { ask } = build(gluten, { candidates: [set] });

    const response = await ask('сет без глютена');

    expect(response.reply_text).toContain('Соевый соус, который кладут в комплект');
  });

  it('keeps the filtered dishes when the model picks none', async () => {
    const { ask } = build(gluten, { selected: [] });

    const response = await ask('Есть что-нибудь без глютена?');

    expect(response.cards.map((c) => c.product_id)).toEqual(['p1']);
    expect(response.reply_text).toContain('не гарантия');
  });

  it('says nothing about soy sauce when none is packed', async () => {
    const { ask } = build(gluten);

    const response = await ask('без глютена');

    expect(response.reply_text).not.toContain('Соевый соус');
  });
});
