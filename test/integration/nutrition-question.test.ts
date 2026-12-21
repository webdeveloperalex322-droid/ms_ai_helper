import { describe, it, expect, vi } from 'vitest';
import { AssistantOrchestratorService } from '@/modules/assistant/services/assistant-orchestrator.service';
import { FallbackService } from '@/modules/assistant/services/fallback.service';
import { CATALOG_SUFFIX } from '@/modules/assistant/services/nutrition-question';
import type {
  NutritionDocumentInfo,
  NutritionMatch,
} from '@/modules/nutrition/services/nutrition-reference.service';
import { cities, cityProducts } from '@/database/schema';

const PHONE = '8 (999) 000-00-00';
const DOC: NutritionDocumentInfo = {
  id: 'doc-1',
  title: 'Информация для потребителя',
  date: '2024-01-17',
  sourceUrl: 'https://disk.yandex.ru/i/WFSfmU64C_wv7g',
};
const TOM_YAM = { product_id: 'p1', name: 'Суп Том Ям', price: 459, currency: 'RUB', calories: 81 };
const ONIGIRI = {
  product_id: 'p2',
  name: 'Онигири с лососем',
  price: 149,
  currency: 'RUB',
  calories: 190,
};

const referenceMatch: NutritionMatch = {
  productId: 'p1',
  source: 'reference',
  method: 'exact',
  items: [
    {
      id: 'item-1',
      name: 'Суп Том Ям',
      section: 'Супы',
      normalized: 'том ям',
      sizeCm: null,
      inSet: false,
      cityMark: null,
      protein: 5.7,
      fat: 3.2,
      carbs: 4.5,
      kcal: 74,
      kj: 310,
      composition: 'бульон том ям, креветка, кальмар, шампиньоны, молоко кокосовое',
      compositionComplete: true,
      netWeightG: 350,
    },
  ],
  catalog: null,
};
const catalogMatch: NutritionMatch = {
  productId: 'p2',
  source: 'catalog',
  method: 'none',
  items: [],
  catalog: { kcal: 190 },
};
const noneMatch: NutritionMatch = {
  productId: 'p2',
  source: 'none',
  method: 'none',
  items: [],
  catalog: null,
};

interface Opts {
  message: string;
  slots?: Record<string, any>;
  candidates?: any[];
  selected?: string;
  reply?: string;
  llmFails?: boolean;
  matches?: NutritionMatch[];
  withNutrition?: boolean;
}

function build(opts: Opts) {
  const logs: any[] = [];
  const candidates = opts.candidates ?? [TOM_YAM];
  const selected = opts.selected ?? candidates[0].product_id;
  const card = candidates.find((c) => c.product_id === selected) ?? candidates[0];
  const rowsFor = async (table: unknown) => {
    if (table === cities) return [{ isActive: true }];
    if (table === cityProducts) {
      return [
        {
          products: { id: card.product_id, name: card.name, imageUrl: null },
          city_products: { price: String(card.price), currency: 'RUB' },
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
    insert: () => ({ values: async (row: any) => void logs.push(row) }),
  };
  const intent = {
    intent: 'product_question',
    slots: opts.slots ?? {},
    need_clarification: false,
    clarification_question: null,
    confidence: 0.9,
  };
  const llmResult = {
    selected: [{ product_id: selected, reason: 'острый суп с креветкой' }],
    reply_text: opts.reply ?? 'В Том Яме 74 ккал на 100 г.',
    quick_replies: [],
  };
  const rerankAndAnswer = vi.fn(async () => {
    if (opts.llmFails) throw new Error('down');
    return llmResult;
  });
  const nutrition = {
    document: vi.fn(async () => DOC),
    lookup: vi.fn(async (input: any) =>
      input.candidates.map(
        (c: any) =>
          (opts.matches ?? [referenceMatch]).find((m) => m.productId === c.product_id) ?? {
            ...noneMatch,
            productId: c.product_id,
          },
      ),
    ),
  };
  const config = {
    get: (key: string) => (key === 'SUPPORT_PHONE' ? PHONE : undefined),
  } as any;

  const orchestrator = new AssistantOrchestratorService(
    db as any,
    { rerankAndAnswer } as any,
    { parse: vi.fn(async () => intent) } as any,
    { buildWithContext: vi.fn(async () => ({ candidates })) } as any,
    { validate: vi.fn(async () => ({ valid: true, sanitized: llmResult, errors: [] })) } as any,
    new FallbackService(),
    config,
    { prefetch: vi.fn() } as any,
    { fingerprint: async () => null } as any,
    opts.withNutrition === false ? undefined : (nutrition as any),
  );

  const ask = () =>
    orchestrator.handle({ rn: 'rn', br: 'br', target: 'WEB', userMessage: opts.message });
  return { ask, logs, rerankAndAnswer, nutrition };
}

describe('nutrition question (spec 024)', () => {
  it('reference figures: date suffix, link to the document, log', async () => {
    const { ask, logs, rerankAndAnswer } = build({ message: 'сколько калорий в супе Том Ям' });
    const answer = await ask();

    expect(answer.reply_text).toBe(
      'В Том Яме 74 ккал на 100 г.\n\nКБЖУ и состав — по справочнику сети на 17.01.2024.',
    );
    expect(answer.actions).toContainEqual({
      type: 'open_url',
      url: DOC.sourceUrl,
      title: 'Калорийность и состав',
    });
    expect(answer.cards.map((c) => c.product_id)).toEqual(['p1']);

    const sent = (rerankAndAnswer.mock.calls[0] as any)[0].candidates[0];
    expect(sent.nutrition.source).toBe('reference');
    expect(sent.nutrition.variants[0].kcal).toBe(74);

    expect(logs[0].validationStatus).toBe('valid');
    expect(logs[0].llmResponse.nutrition).toEqual({
      document_id: 'doc-1',
      document_date: '2024-01-17',
      items: [{ product_id: 'p1', source: 'reference', item_ids: ['item-1'] }],
      guard: false,
    });
  });

  it('only the product card: catalogue suffix, no link', async () => {
    const { ask } = build({
      message: 'сколько калорий в онигири',
      candidates: [ONIGIRI],
      matches: [catalogMatch],
      reply: 'В онигири 190 ккал на 100 г.',
    });
    const answer = await ask();
    expect(answer.reply_text).toBe(`В онигири 190 ккал на 100 г.\n\n${CATALOG_SUFFIX}`);
    expect(answer.actions.some((a) => a.type === 'open_url')).toBe(false);
  });

  it('no figures anywhere: phone and the document link', async () => {
    const { ask } = build({
      message: 'сколько калорий в онигири',
      candidates: [ONIGIRI],
      matches: [noneMatch],
      reply: 'Калорийность этого блюда не указана.',
    });
    const answer = await ask();
    expect(answer.reply_text).toContain(`по телефону ${PHONE}`);
    expect(answer.actions).toContainEqual(expect.objectContaining({ type: 'open_url' }));
  });

  it('LLM timeout: template from the reference, cards kept', async () => {
    const { ask, logs } = build({ message: 'КБЖУ Том Яма', llmFails: true });
    const answer = await ask();
    expect(answer.reply_text).toBe(
      'Суп Том Ям: 74 ккал на 100 г, белки 5,7 г, жиры 3,2 г, углеводы 4,5 г, порция 350 г.' +
        '\n\nКБЖУ и состав — по справочнику сети на 17.01.2024.',
    );
    expect(answer.cards.map((c) => c.product_id)).toEqual(['p1']);
    expect(logs[0].validationStatus).toBe('llm_timeout');
    expect(logs[0].llmResponse.nutrition.document_id).toBe('doc-1');
  });

  it('a figure the model was not given: template and nutrition_guard', async () => {
    const { ask, logs } = build({
      message: 'сколько калорий в Том Яме',
      reply: 'В Том Яме 95 ккал на 100 г.',
    });
    const answer = await ask();
    expect(answer.reply_text).toMatch(/^Суп Том Ям: 74 ккал на 100 г/);
    expect(logs[0].validationStatus).toBe('nutrition_guard');
    expect(logs[0].llmResponse.nutrition.guard).toBe(true);
  });

  it('picking light dishes stays on the catalogue (FR-013)', async () => {
    const { ask, nutrition, rerankAndAnswer, logs } = build({
      message: 'покажи роллы до 300 ккал',
      slots: { calories_max: 300 },
      reply: 'Вот лёгкие роллы.',
    });
    const answer = await ask();
    expect(nutrition.lookup).not.toHaveBeenCalled();
    expect((rerankAndAnswer.mock.calls[0] as any)[0].candidates[0].nutrition).toBeUndefined();
    expect(answer.reply_text).toBe('Вот лёгкие роллы.');
    expect(logs[0].llmResponse).toBeNull();
  });

  it('calorie picking without calories_max slot stays on the catalogue too', async () => {
    const { ask, nutrition } = build({
      message: 'покажи роллы до 300 ккал',
      reply: 'Вот лёгкие роллы.',
    });
    const answer = await ask();
    expect(nutrition.lookup).not.toHaveBeenCalled();
    expect(answer.reply_text).toBe('Вот лёгкие роллы.');
  });

  it('ordinary product question does not touch the reference', async () => {
    const { ask, nutrition } = build({ message: 'посоветуй суп', reply: 'Попробуйте Том Ям.' });
    const answer = await ask();
    expect(nutrition.lookup).not.toHaveBeenCalled();
    expect(answer.reply_text).toBe('Попробуйте Том Ям.');
  });

  it('composition answer carries the document date', async () => {
    const { ask } = build({
      message: 'что входит в Том Ям',
      reply: 'В Том Яме креветка, кальмар и шампиньоны.',
    });
    const answer = await ask();
    expect(answer.reply_text).toContain('по справочнику сети на 17.01.2024');
  });

  it('allergy wording is unchanged and skips the reference (FR-011)', async () => {
    const message = 'у меня аллергия на арахис, что в поке';
    const slots = { allergens: ['арахис'] };
    const withRef = build({ message, slots, reply: 'Вот поке.' });
    const without = build({ message, slots, reply: 'Вот поке.', withNutrition: false });
    const a = await withRef.ask();
    const b = await without.ask();
    expect(a.reply_text).toBe(b.reply_text);
    expect(a.actions).toEqual(b.actions);
    expect(withRef.nutrition.lookup).not.toHaveBeenCalled();
  });
});
