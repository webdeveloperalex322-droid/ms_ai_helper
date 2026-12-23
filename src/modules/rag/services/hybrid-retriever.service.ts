import { Injectable } from '@nestjs/common';
import { VectorSearchService } from './vector-search.service';
import { KeywordSearchService } from './keyword-search.service';
import { EmbeddingService } from './embedding.service';
import {
  CatalogService,
  CatalogFilters,
  ProductWithCityData,
} from '../../catalog/services/catalog.service';
import { needsReference } from '../../catalog/ingredient-exclusions';

export interface RetrievalQuery {
  query: string;
  /** Text for the vector search when it differs from the keywords, e.g. the guest's own words. */
  semanticQuery?: string;
  rn: string;
  br: string;
  target: string;
  filters?: CatalogFilters;
  shortlistSize?: number;
}

export interface RetrievalCandidate {
  product: ProductWithCityData;
  score: number;
  semanticScore: number;
  keywordScore: number;
}

@Injectable()
export class HybridRetrieverService {
  constructor(
    private readonly vectorSearch: VectorSearchService,
    private readonly keywordSearch: KeywordSearchService,
    private readonly embeddingService: EmbeddingService,
    private readonly catalogService: CatalogService,
  ) {}

  async retrieve(input: RetrievalQuery): Promise<RetrievalCandidate[]> {
    const shortlistSize = input.shortlistSize ?? 30;

    // "The cheapest" is a property of the whole menu: similarity search has no say in it.
    if (input.filters?.sort) {
      const sorted = await this.catalogService.findByCity(
        input.rn,
        input.br,
        input.target,
        input.filters,
      );
      return sorted.slice(0, shortlistSize).map((product) => ({
        product,
        score: 0.5,
        semanticScore: 0,
        keywordScore: 0,
      }));
    }

    const candidateMap = await this.searchScores(input);

    if (candidateMap.size === 0) {
      // Fallback: get all available products for city
      const allProducts = await this.catalogService.findByCity(
        input.rn,
        input.br,
        input.target,
        input.filters,
      );
      return allProducts.slice(0, shortlistSize).map((p) => ({
        product: p,
        score: 0.5,
        semanticScore: 0,
        keywordScore: 0,
      }));
    }

    // 4. Hydrate products
    const allProducts = await this.catalogService.findByCity(
      input.rn,
      input.br,
      input.target,
      input.filters,
    );

    const productMap = new Map(allProducts.map((p) => [p.id, p]));

    // 5. Score and filter
    const candidates: RetrievalCandidate[] = [];
    for (const [productId, scores] of candidateMap) {
      const product = productMap.get(productId);
      if (!product) continue; // filtered out by catalog filters

      const score = this.computeScore(scores, product, input.filters ?? {});
      candidates.push({ product, score, ...scores });
    }

    // The search takes the top hits of the whole menu, so a small category can be missing from
    // them entirely. Its products are known exactly: append the ones the search did not rank.
    // The same goes for the few dishes that fit a diet or a wish about heat, and for gluten or
    // soy sauce: the vector of "без глютена" points nowhere in particular (spec 026, FR-010).
    const { categoryIds, categoryNames, categorySlugs, diet, spicy, excludedIngredients } =
      input.filters ?? {};
    if (
      diet ||
      needsReference(excludedIngredients) ||
      spicy != null ||
      categoryIds?.length ||
      categoryNames?.length ||
      categorySlugs?.length
    ) {
      for (const product of allProducts) {
        if (candidateMap.has(product.id)) continue;
        const scores = { semanticScore: 0, keywordScore: 0 };
        const score = this.computeScore(scores, product, input.filters ?? {});
        candidates.push({ product, score, ...scores });
      }
    }

    // 6. Sort and return shortlist
    return candidates.sort((a, b) => b.score - a.score).slice(0, shortlistSize);
  }

  /**
   * Candidates of each group of a suggestion, best first (spec 027). The menu is searched once —
   * one embedding, one vector and one keyword search — and every dish of a group is kept, ranked
   * by those scores: a group is small enough to show in full, and a dish the search missed still
   * belongs to it. Ranking uses the guest's filters only: the group's own filter matches all its
   * dishes alike and would flatten the order.
   */
  async retrieveGroups(
    input: RetrievalQuery,
    groupFilters: CatalogFilters[],
  ): Promise<RetrievalCandidate[][]> {
    const base = input.filters ?? {};
    const scoresById = base.sort ? new Map() : await this.searchScores(input);
    const none = { semanticScore: 0, keywordScore: 0 };

    return Promise.all(
      groupFilters.map(async (groupFilter) => {
        const products = await this.catalogService.findByCity(input.rn, input.br, input.target, {
          ...base,
          ...groupFilter,
        });
        const ranked = products.map((product) => {
          const scores = scoresById.get(product.id) ?? none;
          return { product, score: this.computeScore(scores, product, base), ...scores };
        });
        // Sorted by the catalogue already ("the cheapest"): keep that order.
        return base.sort ? ranked : ranked.sort((a, b) => b.score - a.score);
      }),
    );
  }

  /** Vector and keyword scores by product id; without a vector the keyword search still works. */
  private async searchScores(
    input: RetrievalQuery,
  ): Promise<Map<string, { semanticScore: number; keywordScore: number }>> {
    // 1. Embed query
    const queryVector = await this.embeddingService
      .embedQuery(input.semanticQuery ?? input.query)
      .catch(() => null);

    // 2. Parallel search
    const [vectorResults, keywordResults] = await Promise.all([
      queryVector
        ? this.vectorSearch
            .search(queryVector, {
              rn: input.rn,
              br: input.br,
              target: input.target,
              topK: 50,
            })
            .catch(() => [])
        : [],
      this.keywordSearch.search(input.query, input.rn, input.br, input.target, 50).catch(() => []),
    ]);

    // 3. Merge candidates (deduplicate by product_id)
    const candidateMap = new Map<string, { semanticScore: number; keywordScore: number }>();

    for (const r of vectorResults) {
      candidateMap.set(r.productId, { semanticScore: r.score, keywordScore: 0 });
    }

    for (const r of keywordResults) {
      const existing = candidateMap.get(r.productId);
      if (existing) {
        existing.keywordScore = r.score;
      } else {
        candidateMap.set(r.productId, { semanticScore: 0, keywordScore: r.score });
      }
    }

    return candidateMap;
  }

  private computeScore(
    scores: { semanticScore: number; keywordScore: number },
    product: ProductWithCityData,
    filters: CatalogFilters,
  ): number {
    let score = scores.semanticScore * 0.35 + scores.keywordScore * 0.2;

    // Slot match bonus
    let slotMatch = 0;

    const inCategoryById = Boolean(
      filters.categoryIds?.length && product.categoryId
        ? filters.categoryIds.includes(product.categoryId)
        : false,
    );
    const inCategoryByName = Boolean(
      filters.categoryNames?.length && product.categoryName
        ? filters.categoryNames.some(
            (name) => name.toLowerCase() === product.categoryName!.toLowerCase(),
          )
        : false,
    );
    if (inCategoryById || inCategoryByName) slotMatch += 20;

    if (filters.preferredIngredients?.length) {
      const ingredients = (product.ingredients as string[] | null) ?? [];
      const matches = filters.preferredIngredients.filter((ing) =>
        ingredients.map((i) => i.toLowerCase()).includes(ing.toLowerCase()),
      ).length;
      slotMatch += Math.min(matches * 15, 40);
    }

    if (filters.attributeNames?.length) {
      const attrs = (product.attributes as { id: string; name: string }[] | null) ?? [];
      const attrNames = attrs.map((a) => a.name.toLowerCase());
      const matches = filters.attributeNames.filter((n) =>
        attrNames.includes(n.toLowerCase()),
      ).length;
      slotMatch += matches * 10;
    }

    score += slotMatch * 0.25;
    score += 0.1; // availability bonus (already filtered)

    return Math.min(score, 1);
  }
}
