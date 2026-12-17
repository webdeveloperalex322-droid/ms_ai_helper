import { describe, it, expect, vi } from 'vitest';
import { ResponseValidatorService } from '../services/response-validator.service';

function makeContext(overrides: Partial<any> = {}): any {
  return {
    rn: 'sushimaster',
    br: 'test_city',
    target: 'WEB',
    slots: {},
    shortlistIds: ['p1', 'p2'],
    bannedPhrases: ['придумал'],
    maxCards: 5,
    ...overrides,
  };
}

function makeCatalogService(product: any = null) {
  return {
    findById: vi.fn().mockResolvedValue(product),
  } as any;
}

describe('ResponseValidatorService', () => {
  it('passes a valid response when product is in shortlist and available', async () => {
    const product = {
      cityProduct: {
        isAvailable: true,
        isValid: true,
        price: '500',
        br: 'test_city',
        target: 'WEB',
      },
      ingredients: [],
      allergens: [],
      tags: [],
    };
    const catalogService = makeCatalogService(product);
    const validator = new ResponseValidatorService(catalogService);

    const result = await validator.validate(
      { selected: [{ product_id: 'p1', reason: 'вкусно' }], reply_text: 'Вот подходящие роллы' },
      makeContext({ shortlistIds: ['p1'] }),
    );
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('fails when card product is not in shortlist', async () => {
    const validator = new ResponseValidatorService(makeCatalogService());
    const result = await validator.validate(
      { selected: [{ product_id: 'ghost', reason: 'test' }], reply_text: 'Товар' },
      makeContext({ shortlistIds: ['p1'] }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'NOT_IN_SHORTLIST')).toBe(true);
  });

  it('fails when product is unavailable', async () => {
    const product = {
      cityProduct: {
        isAvailable: false,
        isValid: true,
        price: '500',
        br: 'test_city',
        target: 'WEB',
      },
      ingredients: [],
      allergens: [],
      tags: [],
    };
    const validator = new ResponseValidatorService(makeCatalogService(product));
    const result = await validator.validate(
      { selected: [{ product_id: 'p1', reason: 'test' }], reply_text: 'Товар' },
      makeContext({ shortlistIds: ['p1'] }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'PRODUCT_UNAVAILABLE')).toBe(true);
  });

  it('fails when price exceeds budget', async () => {
    const product = {
      cityProduct: {
        isAvailable: true,
        isValid: true,
        price: '2000',
        br: 'test_city',
        target: 'WEB',
      },
      ingredients: [],
      allergens: [],
      tags: [],
    };
    const validator = new ResponseValidatorService(makeCatalogService(product));
    const result = await validator.validate(
      { selected: [{ product_id: 'p1', reason: 'test' }], reply_text: 'Товар' },
      makeContext({ shortlistIds: ['p1'], slots: { budget_max: 1000 } }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'BUDGET_EXCEEDED')).toBe(true);
  });

  it('fails when reply text contains banned phrase', async () => {
    const validator = new ResponseValidatorService(makeCatalogService());
    const result = await validator.validate(
      { selected: [], reply_text: 'Я придумал этот товар для вас' },
      makeContext({ bannedPhrases: ['придумал'] }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'BANNED_PHRASE')).toBe(true);
  });

  it('fails when reply text contains allergy safety claim', async () => {
    const validator = new ResponseValidatorService(makeCatalogService());
    const result = await validator.validate(
      { selected: [], reply_text: 'Этот продукт 100% безопасно для вас' },
      makeContext(),
    );
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'ALLERGY_SAFETY_CLAIM')).toBe(true);
  });

  it('applies the same exclusion rules as the shortlist (spec 013)', async () => {
    const product = {
      name: 'Ролл Острый с курицей',
      cityProduct: { isAvailable: true, isValid: true, price: '299' },
      ingredients: ['курица', 'оранжевая икра масаго'],
      allergens: null,
      tags: [],
    };
    const validator = new ResponseValidatorService(makeCatalogService(product));

    const result = await validator.validate(
      { selected: [{ product_id: 'p1', reason: 'без рыбы' }], reply_text: 'Вот роллы' },
      makeContext({ slots: { excluded_ingredients: ['рыба'] } }),
    );

    expect(result.sanitized.selected).toEqual([]);
    expect(result.errors.some((e) => e.code === 'EXCLUDED_INGREDIENT')).toBe(true);
  });

  it.each([
    'Мы подобрали для вас безопасные роллы без рыбы.',
    'Эти блюда абсолютно безопасны.',
    'Роллы подходят аллергикам.',
    'Гипоаллергенный выбор.',
  ])('removes a safety claim in any word form: %s', async (claim) => {
    const validator = new ResponseValidatorService(makeCatalogService());
    const result = await validator.validate(
      { selected: [], reply_text: `${claim} Попробуйте Куритос!` },
      makeContext(),
    );

    expect(result.errors.some((e) => e.code === 'ALLERGY_SAFETY_CLAIM')).toBe(true);
    expect(result.sanitized.reply_text).toBe('Попробуйте Куритос!');
  });

  it('never leaves the reply empty after removing a claim', async () => {
    const validator = new ResponseValidatorService(makeCatalogService());
    const result = await validator.validate(
      { selected: [], reply_text: 'Это безопасные роллы.' },
      makeContext(),
    );

    expect(result.sanitized.reply_text).toBe('Вот что нашлось по вашему запросу.');
  });

  it('cleans safety claims out of card reasons and quick replies', async () => {
    const product = {
      name: 'Ролл Куритос',
      cityProduct: { isAvailable: true, isValid: true, price: '269' },
      ingredients: ['курица'],
      allergens: null,
      tags: [],
    };
    const validator = new ResponseValidatorService(makeCatalogService(product));
    const result = await validator.validate(
      {
        selected: [{ product_id: 'p1', reason: 'безопасный выбор' }],
        reply_text: 'Вот роллы',
        quick_replies: ['Безопасные сеты', 'Показать сеты'],
      },
      makeContext(),
    );

    // The safety promise is gone; the composition tells the dish apart instead of a neutral phrase.
    expect(result.sanitized.selected[0].reason).toBe('в составе: курица');
    expect(result.sanitized.quick_replies).toEqual(['Показать сеты']);
  });
});

describe('ResponseValidatorService — wording', () => {
  it.each([
    ['Берите роллы. Общая сумма — 1495 ₽.', 'Берите роллы.'],
    ['В списке кандидатов напитков нет. Есть десерты.', 'Есть десерты.'],
    ['Самое дешёвое — гункан за 89 ₽.', 'Самое дешёвое — гункан за 89 ₽.'],
  ])('%s', async (reply_text, expected) => {
    const validator = new ResponseValidatorService(makeCatalogService());
    const result = await validator.validate({ selected: [], reply_text }, makeContext());
    expect(result.sanitized.reply_text).toBe(expected);
  });
});
