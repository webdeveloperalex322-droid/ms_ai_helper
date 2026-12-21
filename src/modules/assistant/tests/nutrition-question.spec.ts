import { describe, it, expect } from 'vitest';
import {
  CATALOG_SUFFIX,
  checkNutritionNumbers,
  formatFigure,
  isCaloriePicking,
  isCompositionQuestion,
  isNutritionQuestion,
  noDataText,
  nutritionTargets,
  nutritionTemplate,
  toCandidateNutrition,
  trimComposition,
  withNutritionNotice,
} from '@/modules/assistant/services/nutrition-question';
import type {
  NutritionDocumentInfo,
  NutritionItem,
  NutritionMatch,
} from '@/modules/nutrition/services/nutrition-reference.service';

const DOC: NutritionDocumentInfo = {
  id: 'doc-1',
  title: 'Информация для потребителя',
  date: '2024-01-17',
  sourceUrl: 'https://disk.yandex.ru/i/WFSfmU64C_wv7g',
};
const PHONE = '8 (800) 707-55-50';

function item(over: Partial<NutritionItem> = {}): NutritionItem {
  return {
    id: 'i1',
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
    composition: 'бульон том ям, креветка, кальмар, шампиньоны, томаты черри, молоко кокосовое',
    compositionComplete: true,
    netWeightG: 350,
    ...over,
  };
}

const reference = (over: Partial<NutritionMatch> = {}): NutritionMatch => ({
  productId: 'p1',
  source: 'reference',
  method: 'exact',
  items: [item()],
  catalog: null,
  ...over,
});
const catalog: NutritionMatch = {
  productId: 'p2',
  source: 'catalog',
  method: 'none',
  items: [],
  catalog: { kcal: 180, protein: 6, fat: 4, carbs: 30, weight: 120 },
};
const none: NutritionMatch = {
  productId: 'p3',
  source: 'none',
  method: 'none',
  items: [],
  catalog: null,
};

describe('isNutritionQuestion', () => {
  it.each([
    'сколько калорий в супе Том Ям',
    'КБЖУ Филадельфии',
    'сколько белка в поке с лососем',
    'какой состав у ролла Калифорния',
    'из чего сделан Рамен',
    'что входит в сет Самурай',
    'есть ли глутамат в супе Рамен',
    'есть ли кинза в Том Яме',
    'сколько грамм в порции',
    'а жиры какие?',
  ])('true: %s', (msg) => expect(isNutritionQuestion(msg)).toBe(true));

  it.each([
    'есть ли у вас роллы',
    'есть ли у вас роллы в темпуре',
    'составь мне сет на троих',
    'хочу что-нибудь не жирное',
    'покажи пиццу',
  ])('false: %s', (msg) => expect(isNutritionQuestion(msg)).toBe(false));

  it('trusts the nutrition_question intent', () => {
    expect(isNutritionQuestion('а это?', 'nutrition_question')).toBe(true);
  });

  it('tells composition questions apart', () => {
    expect(isCompositionQuestion('что входит в Том Ям')).toBe(true);
    expect(isCompositionQuestion('сколько калорий в Том Яме')).toBe(false);
  });
});

describe('isCaloriePicking (FR-013)', () => {
  it.each([
    'покажи роллы до 300 ккал',
    'что-нибудь низкокалорийное',
    'самое лёгкое блюдо',
    'суп меньше 200 калорий',
  ])('picking: %s', (msg) => expect(isCaloriePicking(msg)).toBe(true));
  it.each(['сколько калорий в Том Яме', 'КБЖУ Филадельфии'])('question: %s', (msg) =>
    expect(isCaloriePicking(msg)).toBe(false),
  );
});

describe('nutritionTargets', () => {
  it('puts named dishes first and keeps five', () => {
    const list = ['A', 'B', 'Суп Том Ям', 'C', 'D', 'E'].map((name, i) => ({
      product_id: `p${i}`,
      name,
      price: 1,
      currency: 'RUB',
    }));
    const targets = nutritionTargets(list, ['том ям']);
    expect(targets.map((c) => c.name)).toEqual(['Суп Том Ям', 'A', 'B', 'C', 'D']);
  });
});

describe('toCandidateNutrition', () => {
  it('reference: per-variant figures, labels and composition', () => {
    const n = toCandidateNutrition(
      reference({ items: [item({ sizeCm: 30 }), item({ id: 'i2', sizeCm: 40, kcal: 250 })] }),
    );
    expect(n?.source).toBe('reference');
    expect(n?.variants.map((v) => v.label)).toEqual(['30 см', '40 см']);
    expect(n?.variants[0]).toMatchObject({ kcal: 74, protein: 5.7, net_weight_g: 350 });
    expect(n?.variants[0].composition).toContain('креветка');
  });

  it('catalog: figures without composition', () => {
    const n = toCandidateNutrition(catalog);
    expect(n).toEqual({
      source: 'catalog',
      variants: [{ kcal: 180, protein: 6, fat: 4, carbs: 30, net_weight_g: 120 }],
    });
    expect(n?.variants[0].composition).toBeUndefined();
  });

  it('none or catalogue without kcal: nothing', () => {
    expect(toCandidateNutrition(none)).toBeUndefined();
    expect(toCandidateNutrition({ ...catalog, catalog: { weight: 120 } })).toBeUndefined();
  });

  it('passes composition_complete=false through', () => {
    const n = toCandidateNutrition(reference({ items: [item({ compositionComplete: false })] }));
    expect(n?.variants[0].composition_complete).toBe(false);
  });
});

describe('trimComposition', () => {
  const long = Array.from({ length: 80 }, (_, i) => `ингредиент${i}`).join(', ') + ', кунжут белый';

  it('cuts at a comma within the limit', () => {
    const cut = trimComposition(long);
    expect(cut.length).toBeLessThanOrEqual(601);
    expect(cut.endsWith('…')).toBe(true);
    expect(cut).not.toMatch(/ингредиент\d+,…$/);
  });

  it('keeps the fragment with the ingredient the guest asked about', () => {
    const cut = trimComposition(long, 'есть ли кунжут в этом ролле');
    expect(cut).toContain('кунжут');
    expect(cut.length).toBeLessThanOrEqual(602);
  });

  it('short compositions stay whole', () => {
    expect(trimComposition('рис, нори')).toBe('рис, нори');
  });
});

describe('nutritionTemplate', () => {
  it('uses decimal comma and portion weight', () => {
    const text = nutritionTemplate(
      [{ name: 'Суп Том Ям', nutrition: toCandidateNutrition(reference()) }],
      PHONE,
    );
    expect(text).toBe(
      'Суп Том Ям: 74 ккал на 100 г, белки 5,7 г, жиры 3,2 г, углеводы 4,5 г, порция 350 г.',
    );
  });

  it('no figures: no-data text with phone', () => {
    expect(nutritionTemplate([{ name: 'X' }], PHONE)).toBe(noDataText(PHONE));
  });

  it('formatFigure drops trailing zeros', () => {
    expect(formatFigure(12)).toBe('12');
    expect(formatFigure(12.5)).toBe('12,5');
    expect(formatFigure(3.25)).toBe('3,3');
  });
});

describe('checkNutritionNumbers', () => {
  const n = [toCandidateNutrition(reference())!];

  it('accepts per-100 g figures and portion recalculation', () => {
    expect(checkNutritionNumbers('В Том Яме 74 ккал на 100 г, белки 5,7 г.', n)).toBe(true);
    // 74 * 350 / 100 = 259
    expect(checkNutritionNumbers('примерно 259 ккал в расчёте на порцию 350 г', n)).toBe(true);
    // 5.7 * 3.5 = 19.95 → 20 or 20,0
    expect(checkNutritionNumbers('белков около 20 г на порцию', n)).toBe(true);
  });

  it('rejects a figure the model was not given', () => {
    expect(checkNutritionNumbers('В Том Яме 95 ккал на 100 г.', n)).toBe(false);
    expect(checkNutritionNumbers('жиры 7,1 г', n)).toBe(false);
  });

  it('ignores prices and piece counts', () => {
    expect(checkNutritionNumbers('Том Ям стоит 459 ₽, 8 шт.', n)).toBe(true);
  });
});

describe('withNutritionNotice', () => {
  const base = { reply_text: 'В Том Яме 74 ккал на 100 г.', actions: [] as any[] };

  it('reference: date suffix and link to the document', () => {
    const out = withNutritionNotice(base, { matches: [reference()], doc: DOC, phone: PHONE });
    expect(out.reply_text).toBe(
      'В Том Яме 74 ккал на 100 г.\n\nКБЖУ и состав — по справочнику сети на 17.01.2024.',
    );
    expect(out.actions).toEqual([
      { type: 'open_url', url: DOC.sourceUrl, title: 'Калорийность и состав' },
    ]);
  });

  it('catalog: card suffix, no link', () => {
    const out = withNutritionNotice(base, { matches: [catalog], doc: DOC, phone: PHONE });
    expect(out.reply_text.endsWith(CATALOG_SUFFIX)).toBe(true);
    expect(out.actions).toEqual([]);
  });

  it('mixed: both suffixes and the link', () => {
    const out = withNutritionNotice(base, {
      matches: [reference(), catalog],
      doc: DOC,
      phone: PHONE,
    });
    expect(out.reply_text).toContain('по справочнику сети на 17.01.2024');
    expect(out.reply_text).toContain(CATALOG_SUFFIX);
    expect(out.actions).toHaveLength(1);
  });

  it('no data anywhere: phone, and the link when a document exists', () => {
    const out = withNutritionNotice(base, { matches: [none], doc: DOC, phone: PHONE });
    expect(out.reply_text).toContain(noDataText(PHONE));
    expect(out.actions).toHaveLength(1);
    const noDoc = withNutritionNotice(base, { matches: [none], doc: null, phone: PHONE });
    expect(noDoc.actions).toEqual([]);
  });
});
