import { describe, it, expect, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import { CatalogService } from '@/modules/catalog/services/catalog.service';
import { CategoryResolverService } from '@/modules/catalog/services/category-resolver.service';
import { HybridRetrieverService } from '@/modules/rag/services/hybrid-retriever.service';
import { ShortlistBuilderService } from '@/modules/assistant/services/shortlist-builder.service';
import { hotFoodGroups, parseCategoryGroups } from '@/modules/assistant/services/category-groups';
import { IntentResult } from '@/modules/assistant/providers/llm.provider.interface';

/**
 * The menu of Tyumen on 2026-12-23 in miniature: two dozen rolls carry "запеченный" in the name,
 * so one search over "горячие блюда запеченные роллы суп" gave them all 30 places (spec 027).
 */
const CATEGORY_ROWS = [
  { categoryId: 'C-ROLL', slug: 'rolly', name: 'Роллы и суши' },
  { categoryId: 'C-SOUP', slug: 'goryachie-blyuda', name: 'Супы и салаты' },
  { categoryId: 'C-WOK', slug: 'gotovye-voki', name: 'ВОК' },
  { categoryId: 'C-SNACK', slug: 'zakuski', name: 'Закуски' },
];

const row = (id: string, name: string, categoryName: string) => ({
  products: {
    id,
    name,
    categoryId: `SUB-${categoryName}`,
    categoryName,
    ingredients: null,
    allergens: null,
    tags: null,
    imageUrl: null,
  },
  city_products: { price: '350', currency: 'RUB', isAvailable: true },
});

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const CATALOG_ROWS = [
  ...range(24).map((i) => row(`baked${i}`, `Ролл ${i} запеченный`, 'Роллы и суши')),
  ...range(6).map((i) => row(`roll${i}`, `Ролл Филадельфия ${i}`, 'Роллы и суши')),
  ...range(7).map((i) => row(`soup${i}`, `Суп ${i}`, 'Супы и салаты')),
  row('salad1', 'Салат Чука', 'Супы и салаты'),
  row('salad2', 'Салат Цезарь с курицей', 'Супы и салаты'),
  row('gohan', 'Гохан для супа', 'Супы и салаты'),
  ...range(16).map((i) => row(`wok${i}`, `Вок ${i}`, 'ВОК')),
  ...range(10).map((i) => row(`snack${i}`, `Закуска ${i}`, 'Закуски')),
];

function makeDb() {
  const catalogWhere = vi.fn(async (condition: any) => {
    const { sql, params } = new PgDialect().sqlToQuery(condition);
    if (!sql.includes('category_name')) return CATALOG_ROWS;
    return CATALOG_ROWS.filter((r) => params.includes(r.products.categoryName.toLowerCase()));
  });
  return {
    select: () => ({
      from: () => ({
        where: async () => CATEGORY_ROWS,
        innerJoin: () => ({ innerJoin: () => ({ where: catalogWhere }) }),
      }),
    }),
  };
}

function makeBuilder() {
  const db = makeDb() as any;
  const catalog = new CatalogService(db);
  // Keywords: every baked roll scores high, as on prod.
  const keywordSearch = {
    search: vi.fn().mockResolvedValue(
      CATALOG_ROWS.filter((r) => r.products.name.includes('запеч'))
        .slice(0, 50)
        .map((r) => ({ productId: r.products.id, score: 0.9 })),
    ),
  };
  const vectorSearch = { search: vi.fn().mockResolvedValue([]) };
  const embedding = { embedQuery: vi.fn().mockResolvedValue([0.1]) };
  const retriever = new HybridRetrieverService(
    vectorSearch as any,
    keywordSearch as any,
    embedding as any,
    catalog,
  );
  return {
    builder: new ShortlistBuilderService(retriever, new CategoryResolverService(db)),
    embedding,
  };
}

const intent: IntentResult = {
  intent: 'product_recommendation',
  slots: {},
  need_clarification: false,
  clarification_question: null,
  confidence: 1,
};

const HOT_FOOD = {
  retrieval_query: 'суп вок горячие закуски запеченные роллы',
  category_groups: [
    { label: 'супы', category: 'Супы и салаты', name_words: ['суп'] },
    { label: 'ВОК', category: 'ВОК' },
    { label: 'горячие закуски', category: 'Закуски' },
    { label: 'запечённые роллы', category: 'Роллы и суши', name_words: ['запеч'] },
  ],
};

describe('"Добавь что-нибудь горячее" over groups (spec 027)', () => {
  it('gives every group its share of the shortlist', async () => {
    const { builder, embedding } = makeBuilder();

    const { candidates } = await builder.buildWithContext(
      intent,
      'rn',
      'br',
      'WEB',
      HOT_FOOD.retrieval_query,
      undefined,
      parseCategoryGroups(HOT_FOOD),
    );

    expect(candidates).toHaveLength(30);
    const count = (group: string) => candidates.filter((c) => c.group === group).length;
    expect(count('супы')).toBe(7);
    expect(count('ВОК')).toBeGreaterThanOrEqual(7);
    expect(count('горячие закуски')).toBeGreaterThanOrEqual(7);
    expect(count('запечённые роллы')).toBeLessThanOrEqual(12);
    expect(embedding.embedQuery).toHaveBeenCalledTimes(1);
  });

  it('keeps salads, the rice side and plain rolls out', async () => {
    const { builder } = makeBuilder();

    const { candidates } = await builder.buildWithContext(
      intent,
      'rn',
      'br',
      'WEB',
      HOT_FOOD.retrieval_query,
      undefined,
      parseCategoryGroups(HOT_FOOD),
    );

    const ids = candidates.map((c) => c.product_id);
    expect(ids).not.toContain('salad1');
    expect(ids).not.toContain('salad2');
    expect(ids).not.toContain('gohan');
    expect(ids.some((id) => id.startsWith('roll'))).toBe(false);
  });

  it('without groups the same search hands all places to the rolls, as before the fix', async () => {
    const { builder } = makeBuilder();

    const { candidates } = await builder.buildWithContext(
      intent,
      'rn',
      'br',
      'WEB',
      HOT_FOOD.retrieval_query,
    );

    expect(candidates.slice(0, 24).every((c) => c.product_id.startsWith('baked'))).toBe(true);
    expect(candidates.every((c) => c.group === undefined)).toBe(true);
  });
});

describe('hot food typed by the guest (spec 027, US4)', () => {
  it('"Покажи что-нибудь горячее, но без супов" keeps soups out of the shortlist', async () => {
    const { builder } = makeBuilder();
    const groups = hotFoodGroups(
      'Покажи что-нибудь горячее, но без супов',
      parseCategoryGroups(HOT_FOOD),
    )!;

    const { candidates } = await builder.buildWithContext(
      intent,
      'rn',
      'br',
      'WEB',
      HOT_FOOD.retrieval_query,
      'Покажи что-нибудь горячее, но без супов',
      groups,
    );

    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.some((c) => c.product_id.startsWith('soup'))).toBe(false);
    expect(new Set(candidates.map((c) => c.group))).toEqual(
      new Set(['ВОК', 'горячие закуски', 'запечённые роллы']),
    );
  });
});
