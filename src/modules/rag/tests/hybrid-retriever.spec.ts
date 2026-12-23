import { describe, it, expect, vi } from 'vitest';
import { HybridRetrieverService } from '../services/hybrid-retriever.service';

function makeProduct(overrides: Partial<any> = {}): any {
  return {
    id: 'p1',
    rn: 'rn',
    name: 'Ролл',
    categoryId: null,
    ingredients: null,
    tags: null,
    attributes: null,
    cityProduct: { br: 'br', target: 'WEB', price: '499', isAvailable: true },
    ...overrides,
  };
}

function makeService() {
  const vectorSearch = { search: vi.fn().mockResolvedValue([{ productId: 'p1', score: 0.8 }]) };
  const keywordSearch = {
    search: vi.fn().mockResolvedValue([{ productId: 'p1', score: 0.5 }]),
  };
  const embeddingService = { embedQuery: vi.fn().mockResolvedValue([0.1, 0.2]) };
  const catalogService = {
    findByCity: vi.fn().mockResolvedValue([makeProduct()]),
  };
  const service = new HybridRetrieverService(
    vectorSearch as any,
    keywordSearch as any,
    embeddingService as any,
    catalogService as any,
  );
  return { service, catalogService };
}

describe('HybridRetrieverService — query vector', () => {
  const input = { query: 'rolly лосось', rn: 'rn', br: 'br', target: 'WEB' };

  it('embeds the semantic query and keeps the keywords for the text search', async () => {
    const { service } = makeService();

    await service.retrieve({ ...input, semanticQuery: 'Роллы с лососем' });

    expect((service as any).embeddingService.embedQuery).toHaveBeenCalledWith('Роллы с лососем');
    expect((service as any).keywordSearch.search.mock.calls[0][0]).toBe('rolly лосось');
  });

  it('still finds products by keywords when the embedding fails', async () => {
    const { service } = makeService();
    (service as any).embeddingService.embedQuery.mockRejectedValue(new Error('LLM timeout'));

    const results = await service.retrieve(input);

    expect(results.map((r) => r.product.id)).toEqual(['p1']);
    expect((service as any).vectorSearch.search).not.toHaveBeenCalled();
  });
});

describe('HybridRetrieverService — attribute scoring', () => {
  it('boosts score when product attributes match filter attributeNames', async () => {
    const { service, catalogService } = makeService();

    const productWithAttr = makeProduct({
      attributes: [{ id: 'a-001', name: 'Острый' }],
    });
    const productWithout = makeProduct({ id: 'p2', attributes: [] });

    catalogService.findByCity.mockResolvedValue([productWithAttr, productWithout]);

    const vectorSearch = (service as any).vectorSearch;
    vectorSearch.search.mockResolvedValue([
      { productId: 'p1', score: 0.5 },
      { productId: 'p2', score: 0.5 },
    ]);
    const keywordSearch = (service as any).keywordSearch;
    keywordSearch.search.mockResolvedValue([]);

    const results = await service.retrieve({
      query: 'острый ролл',
      rn: 'rn',
      br: 'br',
      target: 'WEB',
      filters: { attributeNames: ['Острый'] },
    });

    const p1 = results.find((r) => r.product.id === 'p1');
    const p2 = results.find((r) => r.product.id === 'p2');

    expect(p1).toBeDefined();
    expect(p2).toBeDefined();
    expect(p1!.score).toBeGreaterThan(p2!.score);
  });

  it('match is case-insensitive', async () => {
    const { service, catalogService } = makeService();
    const product = makeProduct({ attributes: [{ id: 'a-002', name: 'КЛАССИЧЕСКИЙ' }] });
    catalogService.findByCity.mockResolvedValue([product]);

    const results = await service.retrieve({
      query: 'классический',
      rn: 'rn',
      br: 'br',
      target: 'WEB',
      filters: { attributeNames: ['классический'] },
    });

    expect(results[0].score).toBeGreaterThan(0.1);
  });

  it('no boost when attributeNames filter is empty', async () => {
    const { service, catalogService } = makeService();
    const product = makeProduct({ attributes: [{ id: 'a-001', name: 'Острый' }] });
    catalogService.findByCity.mockResolvedValue([product]);

    const withFilter = await service.retrieve({
      query: 'ролл',
      rn: 'rn',
      br: 'br',
      target: 'WEB',
      filters: { attributeNames: [] },
    });

    const withoutFilter = await service.retrieve({
      query: 'ролл',
      rn: 'rn',
      br: 'br',
      target: 'WEB',
      filters: {},
    });

    expect(withFilter[0].score).toBe(withoutFilter[0].score);
  });
});

describe('HybridRetrieverService — category scoring', () => {
  it('boosts score when the product category is among the resolved ids', async () => {
    const { service, catalogService } = makeService();

    const inCategory = makeProduct({ id: 'p1', categoryId: 'CAT-ROLL' });
    const outOfCategory = makeProduct({ id: 'p2', categoryId: 'CAT-DRINK' });
    catalogService.findByCity.mockResolvedValue([inCategory, outOfCategory]);

    const vectorSearch = (service as any).vectorSearch;
    vectorSearch.search.mockResolvedValue([
      { productId: 'p1', score: 0.5 },
      { productId: 'p2', score: 0.5 },
    ]);
    const keywordSearch = (service as any).keywordSearch;
    keywordSearch.search.mockResolvedValue([]);

    const results = await service.retrieve({
      query: 'роллы',
      rn: 'rn',
      br: 'br',
      target: 'WEB',
      filters: { categoryIds: ['CAT-ROLL', 'CAT-ROLL-PREMIUM'] },
    });

    const p1 = results.find((r) => r.product.id === 'p1');
    const p2 = results.find((r) => r.product.id === 'p2');

    expect(p1!.score).toBeGreaterThan(p2!.score);
  });

  it('gives no category boost when no ids were resolved', async () => {
    const { service, catalogService } = makeService();
    const product = makeProduct({ id: 'p1', categoryId: 'CAT-ROLL' });
    catalogService.findByCity.mockResolvedValue([product]);

    const withIds = await service.retrieve({
      query: 'роллы',
      rn: 'rn',
      br: 'br',
      target: 'WEB',
      filters: { categoryIds: ['CAT-ROLL'] },
    });
    const withoutIds = await service.retrieve({
      query: 'роллы',
      rn: 'rn',
      br: 'br',
      target: 'WEB',
      filters: {},
    });

    expect(withIds[0].score).toBeGreaterThan(withoutIds[0].score);
  });
});

describe('HybridRetrieverService — category completeness', () => {
  it('adds category products the search missed, after the ones it found', async () => {
    const { service, catalogService } = makeService();
    catalogService.findByCity.mockResolvedValue([
      makeProduct({ id: 'missed' }),
      makeProduct({ id: 'p1' }),
    ]);

    const results = await service.retrieve({
      query: 'goryachie-blyuda',
      rn: 'rn',
      br: 'br',
      target: 'WEB',
      filters: { categorySlugs: ['goryachie-blyuda'] },
    });

    expect(results.map((r) => r.product.id)).toEqual(['p1', 'missed']);
  });

  it('does not add unrelated products when no category was requested', async () => {
    const { service, catalogService } = makeService();
    catalogService.findByCity.mockResolvedValue([
      makeProduct({ id: 'p1' }),
      makeProduct({ id: 'other' }),
    ]);

    const results = await service.retrieve({ query: 'ролл', rn: 'rn', br: 'br', target: 'WEB' });

    expect(results.map((r) => r.product.id)).toEqual(['p1']);
  });
});

describe('HybridRetrieverService — whole-menu requests', () => {
  const input = { query: 'роллы суши', rn: 'rn', br: 'br', target: 'WEB' };

  it('returns a sorted menu in the order of the catalogue, not of the search', async () => {
    const { service, catalogService } = makeService();
    const menu = ['p3', 'p2', 'p1'].map((id) => makeProduct({ id }));
    catalogService.findByCity.mockResolvedValue(menu);

    const results = await service.retrieve({
      ...input,
      filters: { sort: 'price' },
      shortlistSize: 2,
    });

    expect(results.map((r) => r.product.id)).toEqual(['p3', 'p2']);
  });

  it('adds dishes that fit the diet but were missed by the search', async () => {
    const { service, catalogService } = makeService();
    catalogService.findByCity.mockResolvedValue([makeProduct({ id: 'p9' })]);

    const results = await service.retrieve({ ...input, filters: { diet: 'vegetarian' } });

    expect(results.map((r) => r.product.id)).toEqual(['p9']);
  });

  it('adds every dish without gluten, not only the search hits (spec 026)', async () => {
    const { service, catalogService } = makeService();
    catalogService.findByCity.mockResolvedValue([makeProduct({ id: 'p9' })]);

    const results = await service.retrieve({
      ...input,
      filters: { excludedIngredients: ['глютен'] },
    });

    expect(results.map((r) => r.product.id)).toEqual(['p9']);
  });
});

describe('HybridRetrieverService — groups (spec 027)', () => {
  const input = { query: 'суп вок', rn: 'rn', br: 'br', target: 'WEB' };

  it('searches once and takes each group from the catalogue with its own filter', async () => {
    const { service, catalogService } = makeService();
    const soup = makeProduct({ id: 'soup', name: 'Суп Мисо' });
    const wok = makeProduct({ id: 'wok', name: 'Вок Курица' });
    const wok2 = makeProduct({ id: 'wok2', name: 'Вок Овощи' });
    (service as any).keywordSearch.search.mockResolvedValue([{ productId: 'wok2', score: 0.9 }]);
    catalogService.findByCity.mockImplementation(
      async (_rn: string, _br: string, _t: string, f: any) =>
        f.nameWords?.includes('суп') ? [soup] : [wok, wok2],
    );

    const groups = await service.retrieveGroups({ ...input, filters: { budgetMax: 500 } }, [
      { nameWords: ['суп'] },
      { categoryNames: ['ВОК'] },
    ]);

    expect((service as any).embeddingService.embedQuery).toHaveBeenCalledTimes(1);
    expect((service as any).vectorSearch.search).toHaveBeenCalledTimes(1);
    expect((service as any).keywordSearch.search).toHaveBeenCalledTimes(1);
    expect(catalogService.findByCity.mock.calls.map((c: any[]) => c[3])).toEqual([
      { budgetMax: 500, nameWords: ['суп'] },
      { budgetMax: 500, categoryNames: ['ВОК'] },
    ]);
    expect(groups.map((g) => g.map((c) => c.product.id))).toEqual([['soup'], ['wok2', 'wok']]);
  });

  it('keeps a group empty when the catalogue has nothing for it', async () => {
    const { service, catalogService } = makeService();
    catalogService.findByCity.mockResolvedValue([]);

    const groups = await service.retrieveGroups(input, [{ categoryNames: ['Закуски'] }]);

    expect(groups).toEqual([[]]);
  });
});
