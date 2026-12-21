import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DATABASE_TOKEN, type DrizzleDB } from '../../../database/database.module';
import { cities, nutritionDocuments, nutritionItems } from '../../../database/schema';
import { normalizeName } from '../name-normalizer';
import { NutritionMatcher, type MatchMethod } from '../nutrition-matcher';

/** One row of the active nutrition document, figures per 100 g. */
export interface NutritionItem {
  id: string;
  name: string;
  section: string;
  normalized: string;
  sizeCm: number | null;
  inSet: boolean;
  cityMark: string | null;
  protein: number;
  fat: number;
  carbs: number;
  kcal: number;
  kj: number | null;
  composition: string;
  /** False when the PDF cut the composition: a missing ingredient proves nothing. */
  compositionComplete: boolean;
  netWeightG: number | null;
}

export interface NutritionDocumentInfo {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  sourceUrl: string;
}

export interface CatalogFigures {
  kcal?: number;
  protein?: number;
  fat?: number;
  carbs?: number;
  weight?: number;
}

export interface NutritionLookupCandidate extends CatalogFigures {
  product_id: string;
  name: string;
}

export interface NutritionMatch {
  productId: string;
  /** reference: the document; catalog: the product card (spec Q1 B); none: no figures anywhere. */
  source: 'reference' | 'catalog' | 'none';
  method: MatchMethod;
  /** Document rows; several only for size variants. */
  items: NutritionItem[];
  catalog: CatalogFigures | null;
}

interface CacheEntry {
  documentId: string | null;
  checkedAt: number;
  doc: NutritionDocumentInfo | null;
  matcher: NutritionMatcher<NutritionItem & { id: string }> | null;
}

/** How often the active document id is re-read; a new import shows up within this time. */
export const VERSION_CHECK_MS = 60_000;

/**
 * Read side of the nutrition reference (spec 024, contracts/nutrition-answer.md):
 * the network's active document, held in memory and matched to catalogue
 * products by name. Never throws to the caller: on any failure a candidate
 * falls back to its catalogue figures.
 */
@Injectable()
export class NutritionReferenceService {
  private readonly logger = new Logger(NutritionReferenceService.name);
  private readonly cache = new Map<string, CacheEntry>();
  private readonly cityNames = new Map<string, string | null>();

  constructor(@Inject(DATABASE_TOKEN) protected readonly db: DrizzleDB) {}

  async document(rn: string): Promise<NutritionDocumentInfo | null> {
    try {
      return (await this.entry(rn)).doc;
    } catch (err) {
      this.logger.warn(`Nutrition document unavailable: ${err}`);
      return null;
    }
  }

  async lookup(input: {
    rn: string;
    br?: string | null;
    question?: string | null;
    candidates: NutritionLookupCandidate[];
  }): Promise<NutritionMatch[]> {
    let entry: CacheEntry | null = null;
    let cityName: string | null = null;
    try {
      entry = await this.entry(input.rn);
      cityName = input.br ? await this.cityName(input.rn, input.br) : null;
    } catch (err) {
      this.logger.warn(`Nutrition lookup failed, using catalogue figures: ${err}`);
    }

    return input.candidates.map((c) => {
      const catalog = catalogFigures(c);
      const fallback: NutritionMatch = {
        productId: c.product_id,
        source: catalog ? 'catalog' : 'none',
        method: 'none',
        items: [],
        catalog,
      };
      if (!entry?.matcher) return fallback;
      const m = entry.matcher.match(c.name, { cityName, question: input.question });
      if (m.method === 'none') return fallback;
      // "Креветки панко 6шт": the document weight is for another portion.
      const pieces = normalizeName(c.name).pieces != null;
      const items = pieces ? m.items.map((i) => ({ ...i, netWeightG: null })) : m.items;
      return { productId: c.product_id, source: 'reference', method: m.method, items, catalog };
    });
  }

  private async entry(rn: string): Promise<CacheEntry> {
    const now = this.now();
    const cached = this.cache.get(rn);
    if (cached && now - cached.checkedAt < VERSION_CHECK_MS) return cached;

    const activeId = await this.activeDocumentId(rn);
    if (cached && cached.documentId === activeId) {
      cached.checkedAt = now;
      return cached;
    }

    const loaded = activeId ? await this.loadDocument(activeId) : null;
    const entry: CacheEntry = {
      documentId: activeId,
      checkedAt: now,
      doc: loaded?.doc ?? null,
      matcher: loaded ? new NutritionMatcher(loaded.items, loaded.aliases) : null,
    };
    this.cache.set(rn, entry);
    return entry;
  }

  protected now(): number {
    return Date.now();
  }

  protected async activeDocumentId(rn: string): Promise<string | null> {
    const [row] = await this.db
      .select({ id: nutritionDocuments.id })
      .from(nutritionDocuments)
      .where(and(eq(nutritionDocuments.rn, rn), eq(nutritionDocuments.isActive, true)))
      .limit(1);
    return row?.id ?? null;
  }

  protected async loadDocument(id: string): Promise<{
    doc: NutritionDocumentInfo;
    items: NutritionItem[];
    aliases: Record<string, string | null>;
  } | null> {
    const [doc] = await this.db
      .select()
      .from(nutritionDocuments)
      .where(eq(nutritionDocuments.id, id))
      .limit(1);
    if (!doc) return null;
    const rows = await this.db
      .select()
      .from(nutritionItems)
      .where(eq(nutritionItems.documentId, id));
    return {
      doc: { id: doc.id, title: doc.title, date: doc.documentDate, sourceUrl: doc.sourceUrl },
      aliases: doc.aliases ?? {},
      items: rows.map((r) => ({
        id: r.id,
        name: r.name,
        section: r.section,
        normalized: r.normalizedName,
        sizeCm: r.sizeCm,
        inSet: r.inSet,
        cityMark: r.cityMark,
        protein: Number(r.protein),
        fat: Number(r.fat),
        carbs: Number(r.carbs),
        kcal: Number(r.kcal),
        kj: r.kj == null ? null : Number(r.kj),
        composition: r.composition,
        compositionComplete: r.compositionComplete,
        netWeightG: r.netWeightG,
      })),
    };
  }

  protected async cityName(rn: string, br: string): Promise<string | null> {
    const key = `${rn}:${br}`;
    if (this.cityNames.has(key)) return this.cityNames.get(key)!;
    const [row] = await this.db
      .select({ name: cities.name })
      .from(cities)
      .where(and(eq(cities.rn, rn), eq(cities.br, br)))
      .limit(1);
    const name = row?.name ?? null;
    this.cityNames.set(key, name);
    return name;
  }
}

function catalogFigures(c: CatalogFigures): CatalogFigures | null {
  const out: CatalogFigures = {};
  for (const k of ['kcal', 'protein', 'fat', 'carbs', 'weight'] as const) {
    const v = c[k];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = v;
  }
  return out.kcal != null || out.protein != null || out.fat != null || out.carbs != null
    ? out
    : null;
}
