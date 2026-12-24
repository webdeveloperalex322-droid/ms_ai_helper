import { describe, it, expect, vi } from 'vitest';
import { ShortlistBuilderService } from '../services/shortlist-builder.service';
import { IntentResult } from '../providers/llm.provider.interface';

const RN = 'rn-test';
const BR = 'br-test';
const TARGET = 'WEB';

function makeIntent(slots: Partial<IntentResult['slots']> = {}): IntentResult {
  return {
    intent: 'product_recommendation',
    slots: slots as IntentResult['slots'],
    need_clarification: false,
    clarification_question: null,
    confidence: 0.9,
  };
}

function makeService(resolved: any = { categoryIds: [], labels: [], matched: false }) {
  const hybridRetriever = { retrieve: vi.fn().mockResolvedValue([]) };
  const categoryResolver = { resolve: vi.fn().mockResolvedValue(resolved) };
  const service = new ShortlistBuilderService(hybridRetriever as any, categoryResolver as any);
  return { service, hybridRetriever, categoryResolver };
}

describe('ShortlistBuilderService — category resolution', () => {
  it('passes resolved category ids to the retriever instead of the raw slot', async () => {
    const { service, hybridRetriever, categoryResolver } = makeService({
      categoryIds: ['CAT-ROLL', 'CAT-ROLL-PREMIUM'],
      labels: ['Роллы', 'Премиальные роллы'],
      matched: true,
    });

    await service.build(makeIntent({ category: 'roll' }), RN, BR, TARGET);

    expect(categoryResolver.resolve).toHaveBeenCalledWith(RN, TARGET, 'roll');
    expect(hybridRetriever.retrieve.mock.calls[0][0].filters).toMatchObject({
      categoryIds: ['CAT-ROLL', 'CAT-ROLL-PREMIUM'],
    });
  });

  it('drops the category filter when the slot matches no catalog category', async () => {
    const { service, hybridRetriever } = makeService();

    await service.build(makeIntent({ category: 'фывапролдж' }), RN, BR, TARGET);

    const filters = hybridRetriever.retrieve.mock.calls[0][0].filters;
    expect(filters.categoryIds).toBeUndefined();
  });

  it('does not resolve anything when the slot is absent', async () => {
    const { service, categoryResolver, hybridRetriever } = makeService();

    await service.build(makeIntent({ budget_max: 500 }), RN, BR, TARGET);

    expect(categoryResolver.resolve).not.toHaveBeenCalled();
    expect(hybridRetriever.retrieve.mock.calls[0][0].filters.categoryIds).toBeUndefined();
  });

  it('keeps the other slots in the filters', async () => {
    const { service, hybridRetriever } = makeService({
      categoryIds: ['CAT-ROLL'],
      labels: ['Роллы'],
      matched: true,
    });

    await service.build(
      makeIntent({
        category: 'roll',
        budget_max: 500,
        preferred_ingredients: ['лосось'],
        excluded_ingredients: ['креветка'],
        spicy: false,
      }),
      RN,
      BR,
      TARGET,
    );

    expect(hybridRetriever.retrieve.mock.calls[0][0].filters).toMatchObject({
      categoryIds: ['CAT-ROLL'],
      budgetMax: 500,
      preferredIngredients: ['лосось'],
      excludedIngredients: ['креветка'],
      spicy: false,
      isAvailable: true,
    });
  });

  it('still sends the category word in the retrieval query when it did not resolve', async () => {
    const { service, hybridRetriever } = makeService();

    await service.build(makeIntent({ category: 'роллы' }), RN, BR, TARGET);

    expect(hybridRetriever.retrieve.mock.calls[0][0].query).toContain('роллы');
  });

  it('exposes the resolved labels for user-facing texts', async () => {
    const { service } = makeService({
      categoryIds: ['CAT-ROLL'],
      labels: ['Роллы'],
      matched: true,
    });

    const result = await service.buildWithContext(makeIntent({ category: 'roll' }), RN, BR, TARGET);

    expect(result.categoryLabel).toBe('Роллы');
    expect(result.candidates).toEqual([]);
  });
});

describe('ShortlistBuilderService — semantic query', () => {
  const semanticQueryFor = async (slots: Record<string, unknown>, preset?: string) => {
    const { service, hybridRetriever } = makeService();
    await service.buildWithContext(makeIntent(slots), RN, BR, TARGET, preset, 'слова гостя');
    return hybridRetriever.retrieve.mock.calls[0][0].semanticQuery;
  };

  it("uses the guest's words", async () => {
    expect(await semanticQueryFor({ category: 'roll' })).toBe('слова гостя');
  });

  it('does not use them for exclusions, diets, allergies and presets', async () => {
    expect(await semanticQueryFor({ excluded_ingredients: ['рыба'] })).toBeUndefined();
    expect(await semanticQueryFor({ diet: 'vegan' })).toBeUndefined();
    expect(await semanticQueryFor({ allergy_risk: true })).toBeUndefined();
    expect(await semanticQueryFor({}, 'запрос подсказки')).toBeUndefined();
  });
});

describe('ShortlistBuilderService — category without products in the city', () => {
  const pizza = {
    categoryIds: ['c'],
    categorySlugs: ['monopizza'],
    labels: ['Пицца'],
    matched: true,
  };

  it('looks for similar dishes in the whole menu', async () => {
    const { service, hybridRetriever } = makeService(pizza);
    await service.build(makeIntent({ category: 'monopizza' }), RN, BR, TARGET);

    const retry = hybridRetriever.retrieve.mock.calls[1][0];
    expect(retry.query).toContain('Пицца');
    expect(retry.filters.categorySlugs).toBeUndefined();
  });

  it('stays empty when the guest set other limits or chose a preset', async () => {
    const { service, hybridRetriever } = makeService(pizza);
    const excluded = { category: 'monopizza', excluded_ingredients: ['рыба'], allergy_risk: true };
    await service.build(makeIntent(excluded), RN, BR, TARGET);
    await service.build(makeIntent({ category: 'monopizza' }), RN, BR, TARGET, 'пицца');
    expect(hybridRetriever.retrieve).toHaveBeenCalledTimes(2);
  });
});

describe('ShortlistBuilderService — category groups (spec 027)', () => {
  const product = (id: string) => ({
    product: { id, name: id, cityProduct: { price: '300', currency: 'RUB' } },
    score: 0.5,
    semanticScore: 0,
    keywordScore: 0,
  });

  function makeGroupService(lists: any[][], resolve: (value: string) => any) {
    const hybridRetriever = {
      retrieve: vi.fn().mockResolvedValue([]),
      retrieveGroups: vi.fn().mockResolvedValue(lists),
    };
    const categoryResolver = {
      resolve: vi.fn().mockImplementation(async (_rn: string, _t: string, v: string) => resolve(v)),
    };
    const service = new ShortlistBuilderService(hybridRetriever as any, categoryResolver as any);
    return { service, hybridRetriever, categoryResolver };
  }

  const matched = (name: string) => ({
    categoryIds: [`id-${name}`],
    categoryNames: [name],
    categorySlugs: [`slug-${name}`],
    labels: [name],
    matched: true,
  });

  it('takes the groups in turn and labels each candidate with its group', async () => {
    const { service, hybridRetriever } = makeGroupService(
      [[product('roll1'), product('roll2'), product('roll3')], [product('soup1')]],
      matched,
    );

    const { candidates } = await service.buildWithContext(
      makeIntent(),
      RN,
      BR,
      TARGET,
      'суп вок',
      undefined,
      [
        { label: 'запечённые роллы', category: 'Роллы и суши', name_words: ['запеч'] },
        { label: 'супы', category: 'Супы и салаты', name_words: ['суп'] },
      ],
    );

    expect(hybridRetriever.retrieve).not.toHaveBeenCalled();
    const [input, groupFilters] = hybridRetriever.retrieveGroups.mock.calls[0];
    expect(input.query).toBe('суп вок');
    expect(groupFilters).toEqual([
      {
        categoryIds: ['id-Роллы и суши'],
        categoryNames: ['Роллы и суши'],
        categorySlugs: ['slug-Роллы и суши'],
        nameWords: ['запеч'],
      },
      {
        categoryIds: ['id-Супы и салаты'],
        categoryNames: ['Супы и салаты'],
        categorySlugs: ['slug-Супы и салаты'],
        nameWords: ['суп'],
      },
    ]);
    expect(candidates.map((c) => [c.product_id, c.group])).toEqual([
      ['roll1', 'запечённые роллы'],
      ['soup1', 'супы'],
      ['roll2', 'запечённые роллы'],
      ['roll3', 'запечённые роллы'],
    ]);
  });

  it('skips a group whose section is not in the menu', async () => {
    const { service, hybridRetriever } = makeGroupService([[product('wok1')]], (v) =>
      v === 'ВОК' ? matched(v) : { matched: false, categoryIds: [], labels: [] },
    );

    const { candidates } = await service.buildWithContext(
      makeIntent(),
      RN,
      BR,
      TARGET,
      'вок',
      undefined,
      [
        { label: 'пицца', category: 'Пицца на углях' },
        { label: 'ВОК', category: 'ВОК' },
      ],
    );

    expect(hybridRetriever.retrieveGroups.mock.calls[0][1]).toHaveLength(1);
    expect(candidates.map((c) => c.group)).toEqual(['ВОК']);
  });

  it('keeps a group of name words only, without a section', async () => {
    const { service, hybridRetriever, categoryResolver } = makeGroupService(
      [[product('soup1')]],
      matched,
    );

    await service.buildWithContext(makeIntent(), RN, BR, TARGET, 'суп', undefined, [
      { label: 'супы', name_words: ['суп'] },
    ]);

    expect(categoryResolver.resolve).not.toHaveBeenCalled();
    expect(hybridRetriever.retrieveGroups.mock.calls[0][1]).toEqual([{ nameWords: ['суп'] }]);
  });

  it('falls back to the plain search when no group can be used', async () => {
    const { service, hybridRetriever } = makeGroupService([], () => ({
      matched: false,
      categoryIds: [],
      labels: [],
    }));

    await service.buildWithContext(makeIntent(), RN, BR, TARGET, 'вок', undefined, [
      { label: 'пицца', category: 'Пицца на углях' },
    ]);

    expect(hybridRetriever.retrieveGroups).not.toHaveBeenCalled();
    expect(hybridRetriever.retrieve).toHaveBeenCalledTimes(1);
  });

  it('applies the guest filters to every group and ignores the single category slot', async () => {
    const { service, hybridRetriever, categoryResolver } = makeGroupService(
      [[product('soup1')]],
      matched,
    );

    await service.buildWithContext(
      makeIntent({ category: 'roll', budget_max: 400, spicy: false }),
      RN,
      BR,
      TARGET,
      'суп',
      undefined,
      [{ label: 'супы', category: 'Супы и салаты' }],
    );

    expect(categoryResolver.resolve).toHaveBeenCalledTimes(1);
    const { filters } = hybridRetriever.retrieveGroups.mock.calls[0][0];
    expect(filters).toMatchObject({ budgetMax: 400, spicy: false });
    expect(filters.categoryIds).toBeUndefined();
  });

  it('drops excluded product names from the groups as well', async () => {
    const { service } = makeGroupService([[product('Суп Мисо'), product('Суп Рамен')]], matched);

    const { candidates } = await service.buildWithContext(
      makeIntent({ excluded_product_names: ['мисо'] }),
      RN,
      BR,
      TARGET,
      'суп',
      undefined,
      [{ label: 'супы', category: 'Супы и салаты' }],
    );

    expect(candidates.map((c) => c.name)).toEqual(['Суп Рамен']);
  });
});

describe('groupedShortlistSize (spec 029)', () => {
  it('makes room for perGroup dishes of every group, between 30 and 60', async () => {
    const { groupedShortlistSize } = await import('../services/shortlist-builder.service');
    const limits = { minGroups: 4, maxGroups: 5, perGroup: 6 };
    expect(groupedShortlistSize(8, limits)).toBe(48);
    expect(groupedShortlistSize(4, limits)).toBe(30);
    expect(groupedShortlistSize(20, limits)).toBe(60);
    expect(groupedShortlistSize(8)).toBe(30);
  });
});
