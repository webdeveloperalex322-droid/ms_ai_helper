import { Injectable, Inject, Optional } from '@nestjs/common';
import { DATABASE_TOKEN, DrizzleDB } from '../../../database/database.module';
import {
  products,
  cityProducts,
  cityProductCategories,
  cities,
  Product,
  CityProduct,
} from '../../../database/schema';
import { eq, and, lte, inArray, or, sql, SQL } from 'drizzle-orm';
import {
  buildCompositionIndex,
  componentsOf,
  hasCompositeEntry,
  needsReference,
  violatesDiet,
  violatesExclusions,
  type Diet,
} from '../ingredient-exclusions';
import { isSpicy, mayBeSpicy } from '../spiciness';
import { NutritionReferenceService } from '../../nutrition/services/nutrition-reference.service';

export type { Diet };
export type CatalogSort = 'price' | 'calories';

/** Chopsticks, sauces and the like: in the menu, but not an answer to "what should I eat". */
const EXTRAS_CATEGORY = 'дополнительно';
/** "Гохан для супа" sits among the soups, but it is a side of rice, not a dish to suggest. */
const SIDE_DISH_NAME = /\sдля\s+супа$/i;

export interface CatalogFilters {
  budgetMax?: number;
  /** Resolved product.category_id values; empty or omitted means no category filter. */
  categoryIds?: string[];
  /**
   * Resolved category display names, matched case-insensitively against
   * product.category_name. The live catalog stores a SUBcategory id on the product, so the
   * name is the only link back to the directory entry.
   */
  categoryNames?: string[];
  /** Resolved category slugs, matched against the links stored by the import for this city. */
  categorySlugs?: string[];
  preferredIngredients?: string[];
  excludedIngredients?: string[];
  /** The exclusion is an allergy: also drop dishes with sauces of undisclosed composition. */
  allergy?: boolean;
  /** Keep only the dishes whose composition fits the diet. */
  diet?: Diet;
  /** Cheapest or lightest first; applied to the whole menu, not to the search hits. */
  sort?: CatalogSort;
  spicy?: boolean;
  /**
   * Upper calorie bound, in the unit the catalogue provider reports. Products
   * without a calorie value are kept: a missing figure is not a heavy dish.
   */
  caloriesMax?: number;
  tags?: string[];
  /**
   * Word stems: keep a dish if a word of its name starts with one of them, case and ё/е aside
   * ("запеч" finds "Запечённый", "суп" does not find "Капсуп"). A group of a suggestion (spec 027).
   */
  nameWords?: string[];
  attributeNames?: string[];
  isAvailable?: boolean;
}

export interface ProductWithCityData extends Product {
  cityProduct: CityProduct;
}

const foldName = (value: string) => value.toLowerCase().replace(/ё/g, 'е');

function nameStartsWordWith(name: string, stems: string[]): boolean {
  const words = foldName(name)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  return stems.some((stem) => words.some((word) => word.startsWith(stem)));
}

/**
 * Whether any of `needles` occurs in the product's ingredients. Comparison is
 * case-insensitive and by substring, so `краб` finds "Краб-микс соус".
 */
function matchesAny(product: { ingredients: unknown }, needles: string[]): boolean {
  const haystack = ((product.ingredients as string[] | null) ?? [])
    .filter((value): value is string => typeof value === 'string')
    .map((value) => value.toLowerCase());

  if (!haystack.length) return false;

  return needles.some((needle) => {
    const value = needle.trim().toLowerCase();
    return value.length > 0 && haystack.some((entry) => entry.includes(value));
  });
}

/** A dish without a calorie figure cannot be called a light one, so it is left out. */
function sortProducts(list: ProductWithCityData[], sort: CatalogSort): ProductWithCityData[] {
  const value = (p: ProductWithCityData) =>
    parseFloat(String(sort === 'price' ? p.cityProduct.price : p.calories));
  return list.filter((p) => value(p) > 0).sort((a, b) => value(a) - value(b));
}

@Injectable()
export class CatalogService {
  constructor(
    @Inject(DATABASE_TOKEN) private readonly db: DrizzleDB,
    @Optional() private readonly nutrition?: NutritionReferenceService,
  ) {}

  async findByCity(
    rn: string,
    br: string,
    target: string,
    filters: CatalogFilters = {},
  ): Promise<ProductWithCityData[]> {
    const conditions = [
      eq(cityProducts.rn, rn),
      eq(cityProducts.br, br),
      eq(cityProducts.target, target),
      eq(cityProducts.isValid, true),
      eq(cities.isActive, true),
      eq(products.isActive, true),
    ];

    if (filters.isAvailable !== false) {
      conditions.push(eq(cityProducts.isAvailable, true));
    }

    if (filters.budgetMax != null) {
      conditions.push(lte(cityProducts.price, String(filters.budgetMax)));
    }

    if (filters.caloriesMax != null) {
      conditions.push(
        or(sql`${products.calories} is null`, lte(products.calories, String(filters.caloriesMax)))!,
      );
    }

    // A product belongs to the requested category if the import linked it there in this city, OR
    // it carries one of the resolved ids or names (catalogs not re-imported since spec 013).
    const categoryMatches: SQL[] = [];
    if (filters.categoryIds?.length) {
      categoryMatches.push(inArray(products.categoryId, filters.categoryIds));
    }
    if (filters.categoryNames?.length) {
      categoryMatches.push(
        inArray(
          sql`lower(${products.categoryName})`,
          filters.categoryNames.map((name) => name.toLowerCase()),
        ),
      );
    }

    if (filters.categorySlugs?.length) {
      categoryMatches.push(
        sql`exists (select 1 from ${cityProductCategories} where ${and(
          eq(cityProductCategories.rn, cityProducts.rn),
          eq(cityProductCategories.br, cityProducts.br),
          eq(cityProductCategories.target, cityProducts.target),
          eq(cityProductCategories.productId, cityProducts.productId),
          inArray(cityProductCategories.categorySlug, filters.categorySlugs),
        )})`,
      );
    }

    if (categoryMatches.length === 1) {
      conditions.push(categoryMatches[0]);
    } else if (categoryMatches.length > 1) {
      conditions.push(or(...categoryMatches) as SQL);
    }

    const rows = await this.db
      .select()
      .from(cityProducts)
      .innerJoin(products, eq(cityProducts.productId, products.id))
      .innerJoin(cities, and(eq(cities.br, cityProducts.br), eq(cities.rn, cityProducts.rn)))
      .where(and(...conditions));

    let results = rows.map((r) => ({ ...r.products, cityProduct: r.city_products }));

    // In-memory filters for JSONB array fields.
    //
    // Matching is by SUBSTRING, not equality: the live catalog writes free text
    // there ("Креветки в панировке", "краб-микс соус", "икра масаго"), so an
    // exact compare let a shrimp roll through a "no fish" filter and found
    // nothing for a "crab" preference (spec 012, checked on Tyumen 2026-10-02).
    if (filters.excludedIngredients?.length) {
      // Gluten and soy sauce also read the nutrition reference composition (spec 026).
      const withReference = needsReference(filters.excludedIngredients);
      if (withReference) results = await this.attachReference(rn, br, results);
      // A set names its rolls, not what is inside them, so their compositions are looked up.
      const index = results.some(hasCompositeEntry)
        ? await this.loadCompositions(rn, withReference ? br : undefined)
        : undefined;
      results = results.filter(
        (p) =>
          !violatesExclusions(p, filters.excludedIngredients!, index, { allergy: filters.allergy }),
      );
    }

    if (filters.diet) {
      const diet = filters.diet;
      const index = results.some(hasCompositeEntry) ? await this.loadCompositions(rn) : undefined;
      results = results.filter((p) => !violatesDiet(p, diet, index));
    }

    const hasCategory =
      filters.categoryIds?.length || filters.categoryNames?.length || filters.categorySlugs?.length;
    if ((filters.diet || filters.sort || filters.spicy != null) && !hasCategory) {
      results = results.filter((p) => p.categoryName?.toLowerCase() !== EXTRAS_CATEGORY);
    }

    const stems = (filters.nameWords ?? []).map((w) => foldName(w.trim())).filter(Boolean);
    if (stems.length) results = results.filter((p) => nameStartsWordWith(p.name, stems));

    if (filters.diet || filters.sort || stems.length) {
      results = results.filter((p) => !SIDE_DISH_NAME.test(p.name.trim()));
    }

    if (filters.sort) results = sortProducts(results, filters.sort);

    if (filters.preferredIngredients?.length) {
      results = results.filter((p) => matchesAny(p, filters.preferredIngredients!));
    }

    if (filters.spicy === true) results = results.filter(isSpicy);

    if (filters.spicy === false) {
      const index = results.some(hasCompositeEntry) ? await this.loadCompositions(rn) : undefined;
      results = results.filter(
        (p) => !mayBeSpicy(p) && !(index && componentsOf(p, index).some(mayBeSpicy)),
      );
    }

    if (filters.tags?.length) {
      results = results.filter((p) =>
        filters.tags!.some((tag) =>
          (p.tags as string[] | null)?.map((t) => t.toLowerCase()).includes(tag.toLowerCase()),
        ),
      );
    }

    return results;
  }

  /** `br` given: the rolls also carry their reference compositions (spec 026). */
  private async loadCompositions(rn: string, br?: string) {
    const rows = await this.db
      .select({
        name: products.name,
        ingredients: products.ingredients,
        allergens: products.allergens,
      })
      .from(products)
      .where(eq(products.rn, rn));
    return buildCompositionIndex(
      br === undefined ? rows : await this.attachReference(rn, br, rows),
    );
  }

  /** Never throws: without the reference service or document the products stay as they are. */
  private async attachReference<T extends { name: string }>(
    rn: string,
    br: string,
    rows: T[],
  ): Promise<Array<T & { reference: { text: string; complete: boolean } | null }>> {
    const found = this.nutrition
      ? await this.nutrition.compositions(
          rn,
          br,
          rows.map((r) => r.name),
        )
      : new Map<string, { text: string; complete: boolean }>();
    return rows.map((r) => ({ ...r, reference: found.get(r.name) ?? null }));
  }

  async findById(
    productId: string,
    rn: string,
    br: string,
    target: string,
  ): Promise<ProductWithCityData | null> {
    const rows = await this.db
      .select()
      .from(cityProducts)
      .innerJoin(products, eq(cityProducts.productId, products.id))
      .where(
        and(
          eq(products.id, productId),
          eq(cityProducts.rn, rn),
          eq(cityProducts.br, br),
          eq(cityProducts.target, target),
        ),
      )
      .limit(1);

    if (!rows.length) return null;
    return { ...rows[0].products, cityProduct: rows[0].city_products };
  }
}
