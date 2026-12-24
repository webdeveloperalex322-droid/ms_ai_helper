import { Injectable, Logger } from '@nestjs/common';
import {
  HybridRetrieverService,
  RetrievalCandidate,
} from '../../rag/services/hybrid-retriever.service';
import { IntentResult, ProductCandidate } from '../providers/llm.provider.interface';
import { CatalogFilters } from '../../catalog/services/catalog.service';
import { CategoryResolverService } from '../../catalog/services/category-resolver.service';
import { CategoryGroup, GroupLimits, interleaveGroups } from './category-groups';

const SHORTLIST_SIZE = 30;
/** Upper bound of a grouped shortlist: every candidate goes into the model's prompt (spec 029). */
const MAX_GROUPED_SHORTLIST = 60;

/** Room for `perGroup` dishes of every group, never less than an ordinary shortlist. */
export function groupedShortlistSize(groupCount: number, limits?: GroupLimits): number {
  if (!limits) return SHORTLIST_SIZE;
  return Math.max(SHORTLIST_SIZE, Math.min(groupCount * limits.perGroup, MAX_GROUPED_SHORTLIST));
}

export interface ShortlistResult {
  candidates: ProductCandidate[];
  /** Display name of the resolved category, for user-facing texts. */
  categoryLabel?: string;
}

@Injectable()
export class ShortlistBuilderService {
  private readonly logger = new Logger(ShortlistBuilderService.name);

  constructor(
    private readonly hybridRetriever: HybridRetrieverService,
    private readonly categoryResolver: CategoryResolverService,
  ) {}

  async build(
    intentResult: IntentResult,
    rn: string,
    br: string,
    target: string,
    retrievalQuery?: string,
  ): Promise<ProductCandidate[]> {
    const result = await this.buildWithContext(intentResult, rn, br, target, retrievalQuery);
    return result.candidates;
  }

  async buildWithContext(
    intentResult: IntentResult,
    rn: string,
    br: string,
    target: string,
    retrievalQuery?: string,
    message?: string,
    categoryGroups: CategoryGroup[] = [],
    groupLimits?: GroupLimits,
  ): Promise<ShortlistResult> {
    const slots = intentResult.slots;

    // Groups decide the sections; the single category slot does not apply then (spec 027).
    const groups = await this.resolveGroups(categoryGroups, rn, target);

    // The slot holds a category name (canonical slug or free text); products store the
    // catalog provider's own id, so it has to be resolved before it can be filtered on.
    const resolved =
      slots.category && !groups.length
        ? await this.categoryResolver.resolve(rn, target, slots.category)
        : null;

    const filters: CatalogFilters = {
      budgetMax: slots.budget_max ?? undefined,
      categoryIds: resolved?.matched ? resolved.categoryIds : undefined,
      categoryNames: resolved?.matched ? resolved.categoryNames : undefined,
      categorySlugs: resolved?.matched ? resolved.categorySlugs : undefined,
      preferredIngredients: slots.preferred_ingredients ?? undefined,
      excludedIngredients: slots.excluded_ingredients ?? undefined,
      allergy: slots.allergy_risk === true,
      diet: slots.diet,
      sort: slots.sort,
      spicy: slots.spicy ?? undefined,
      caloriesMax: slots.calories_max ?? undefined,
      tags: undefined,
      isAvailable: true,
    };

    const query = retrievalQuery ?? this.buildQuery(intentResult);

    // The message is already embedded by now, which saves a request. Not with exclusions: the vector
    // of "без рыбы" is closest to fish, and those hits are then filtered out.
    const excludes = Boolean(
      slots.excluded_ingredients?.length ||
      slots.diet ||
      slots.allergy_risk ||
      slots.spicy === false,
    );
    const semanticQuery = retrievalQuery || excludes ? undefined : message;

    const request = { rn, br, target, shortlistSize: SHORTLIST_SIZE, semanticQuery };
    let candidates: Array<RetrievalCandidate & { group?: string }>;
    if (groups.length) {
      const lists = await this.hybridRetriever.retrieveGroups(
        { ...request, query, filters },
        groups.map((g) => g.filters),
      );
      const size = groupedShortlistSize(groups.length, groupLimits);
      candidates = interleaveGroups(lists, size, (c) => c.product.id).map(({ item, group }) => ({
        ...item,
        group: groups[group].label,
      }));
    } else {
      candidates = await this.hybridRetriever.retrieve({ ...request, query, filters });
    }

    // The directory is shared by all cities, so a category may have no products here ("Пицца" in
    // Tyumen) while a similar dish sits in another one. A request with other limits stays empty.
    const isOnlyCategory =
      !slots.excluded_ingredients?.length &&
      !slots.budget_max &&
      !slots.diet &&
      !slots.allergy_risk;
    if (
      !candidates.length &&
      !groups.length &&
      !retrievalQuery &&
      resolved?.matched &&
      isOnlyCategory
    ) {
      candidates = await this.hybridRetriever.retrieve({
        ...request,
        query: [...resolved.labels, query].join(' '),
        filters: {
          ...filters,
          categoryIds: undefined,
          categoryNames: undefined,
          categorySlugs: undefined,
        },
      });
    }

    // "Looks like X" presets must not return X itself. Telling the model to
    // skip it is not enough — the exemplar is the closest match by every score
    // the retriever has, so it gets dropped here instead (spec 012, FR-005).
    const excludedNames = (slots.excluded_product_names ?? [])
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean);

    const kept = excludedNames.length
      ? candidates.filter((c) => {
          const name = c.product.name.toLowerCase();
          return !excludedNames.some((excluded) => name.includes(excluded));
        })
      : candidates;

    return {
      candidates: kept.map((c) => ({
        product_id: c.product.id,
        name: c.product.name,
        price: parseFloat(String(c.product.cityProduct.price)) || 0,
        currency: c.product.cityProduct.currency ?? 'RUB',
        image_url: c.product.imageUrl ?? undefined,
        ingredients: (c.product.ingredients as string[]) ?? [],
        allergens: (c.product.allergens as string[]) ?? [],
        tags: (c.product.tags as string[]) ?? [],
        category_id: c.product.categoryId ?? undefined,
        ...(c.group ? { group: c.group } : {}),
        calories: parseFloat(String(c.product.calories)) || undefined,
        protein: toFigure(c.product.protein),
        fat: toFigure(c.product.fat),
        carbs: toFigure(c.product.carbs),
        weight: parseFloat(String(c.product.weight)) || undefined,
      })),
      categoryLabel: resolved?.labels[0],
    };
  }

  /**
   * Catalogue filters of the usable groups. A group whose section is not in the menu of the
   * network is skipped with a warning; with none left the suggestion works as before (FR-009).
   */
  private async resolveGroups(
    groups: CategoryGroup[],
    rn: string,
    target: string,
  ): Promise<Array<{ label: string; filters: CatalogFilters }>> {
    const usable: Array<{ label: string; filters: CatalogFilters }> = [];
    for (const group of groups) {
      const filters: CatalogFilters = {};
      if (group.category) {
        const section = await this.categoryResolver.resolve(rn, target, group.category);
        if (!section.matched) {
          this.logger.warn(
            `Suggestion group "${group.label}": section "${group.category}" is not in the menu of rn=${rn} target=${target}`,
          );
          continue;
        }
        filters.categoryIds = section.categoryIds;
        filters.categoryNames = section.categoryNames;
        filters.categorySlugs = section.categorySlugs;
      }
      if (group.name_words?.length) filters.nameWords = group.name_words;
      usable.push({ label: group.label, filters });
    }
    return usable;
  }

  private buildQuery(intent: IntentResult): string {
    const parts: string[] = [];
    const slots = intent.slots;

    if (slots.category) parts.push(slots.category);
    if (slots.preferred_ingredients?.length) parts.push(slots.preferred_ingredients.join(' '));
    if (slots.taste?.length) parts.push(slots.taste.join(' '));
    if (slots.scenario) parts.push(slots.scenario);
    if (slots.product_mentions?.length) parts.push(slots.product_mentions.join(' '));

    return parts.join(' ') || 'роллы суши';
  }
}

/** Numeric column → number; 0 counts (a dish can have no fat), null and junk do not. */
function toFigure(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const n = parseFloat(String(value));
  return Number.isFinite(n) ? n : undefined;
}
