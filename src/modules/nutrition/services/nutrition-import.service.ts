import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DATABASE_TOKEN, type DrizzleDB } from '../../../database/database.module';
import {
  cities,
  cityProducts,
  nutritionDocuments,
  nutritionItems,
  products,
  type NewNutritionItemRow,
} from '../../../database/schema';
import { normalizeName } from '../name-normalizer';
import { NutritionMatcher, type MatchableItem, type MatchMethod } from '../nutrition-matcher';
import { isCompositionComplete, type NutritionSnapshot } from '../snapshot';

export interface NutritionImportOptions {
  rn: string;
  aliases: Record<string, string | null>;
  /** City for the match report; without it every product of the network is checked. */
  br?: string | null;
  dryRun: boolean;
  force: boolean;
}

export interface FuzzyPair {
  product: string;
  item: string;
  score: number;
}

export interface MatchReport {
  cityName: string | null;
  products: number;
  exact: number;
  fuzzy: number;
  alias: number;
  /** Matched products with several size variants. */
  variants: number;
  unmatched: number;
  fuzzyPairs: FuzzyPair[];
  unmatchedNames: string[];
}

export interface NutritionImportReport {
  action: 'inserted' | 'skipped' | 'dry-run';
  documentId: string | null;
  replacedDocumentId: string | null;
  replacedItems: number;
  items: number;
  match: MatchReport;
  durationMs: number;
}

export interface ActiveDocument {
  id: string;
  fileHash: string;
  aliases: Record<string, string | null>;
  itemsCount: number;
}

type PreparedItem = Omit<NewNutritionItemRow, 'documentId'> & { id: string };

/** Writes in batches: one INSERT with 250 rows of 17 columns stays well under the bind limit. */
const INSERT_BATCH = 100;

/**
 * Loads a nutrition snapshot as the network's active document (spec 024,
 * contracts/cli-nutrition.md). The old document is removed in the same
 * transaction, so readers see either the old version or the new one.
 */
@Injectable()
export class NutritionImportService {
  constructor(@Inject(DATABASE_TOKEN) protected readonly db: DrizzleDB) {}

  async importSnapshot(
    snapshot: NutritionSnapshot,
    opts: NutritionImportOptions,
  ): Promise<NutritionImportReport> {
    const started = Date.now();
    const prepared = prepareItems(snapshot);
    const [catalog, cityName, active] = await Promise.all([
      this.catalogNames(opts.rn, opts.br ?? null),
      opts.br ? this.cityName(opts.rn, opts.br) : Promise.resolve(null),
      this.activeDocument(opts.rn),
    ]);
    const match = matchReport(prepared, opts.aliases, catalog, cityName);

    const base = {
      items: prepared.length,
      match,
      replacedDocumentId: active?.id ?? null,
      replacedItems: active?.itemsCount ?? 0,
    };

    if (opts.dryRun) {
      return { ...base, action: 'dry-run', documentId: null, durationMs: Date.now() - started };
    }

    const unchanged =
      active && active.fileHash === snapshot.file_hash && sameAliases(active.aliases, opts.aliases);
    if (unchanged && !opts.force) {
      return {
        ...base,
        action: 'skipped',
        documentId: active.id,
        replacedDocumentId: null,
        replacedItems: 0,
        durationMs: Date.now() - started,
      };
    }

    const documentId = await this.replaceDocument(opts.rn, snapshot, opts.aliases, prepared);
    return { ...base, action: 'inserted', documentId, durationMs: Date.now() - started };
  }

  protected async activeDocument(rn: string): Promise<ActiveDocument | null> {
    const [row] = await this.db
      .select({
        id: nutritionDocuments.id,
        fileHash: nutritionDocuments.fileHash,
        aliases: nutritionDocuments.aliases,
        itemsCount: nutritionDocuments.itemsCount,
      })
      .from(nutritionDocuments)
      .where(and(eq(nutritionDocuments.rn, rn), eq(nutritionDocuments.isActive, true)))
      .limit(1);
    return row ?? null;
  }

  /** Names of the network's products on sale, or of one city's. */
  protected async catalogNames(rn: string, br: string | null): Promise<string[]> {
    const where = br
      ? and(eq(products.rn, rn), eq(products.isActive, true), eq(cityProducts.br, br))
      : and(eq(products.rn, rn), eq(products.isActive, true));
    const rows = await this.db
      .selectDistinct({ name: products.name })
      .from(products)
      .innerJoin(cityProducts, eq(cityProducts.productId, products.id))
      .where(where);
    return rows.map((r) => r.name).sort((a, b) => a.localeCompare(b, 'ru'));
  }

  protected async cityName(rn: string, br: string): Promise<string | null> {
    const [row] = await this.db
      .select({ name: cities.name })
      .from(cities)
      .where(and(eq(cities.rn, rn), eq(cities.br, br)))
      .limit(1);
    return row?.name ?? null;
  }

  protected async replaceDocument(
    rn: string,
    snapshot: NutritionSnapshot,
    aliases: Record<string, string | null>,
    prepared: PreparedItem[],
  ): Promise<string> {
    return this.db.transaction(async (tx) => {
      // Items go with the document (ON DELETE CASCADE).
      await tx
        .delete(nutritionDocuments)
        .where(and(eq(nutritionDocuments.rn, rn), eq(nutritionDocuments.isActive, true)));
      const [doc] = await tx
        .insert(nutritionDocuments)
        .values({
          rn,
          title: snapshot.title,
          sourceUrl: snapshot.source_url,
          documentDate: snapshot.document_date,
          fileHash: snapshot.file_hash,
          itemsCount: prepared.length,
          aliases,
          isActive: true,
          // Set here, not by defaultNow(): Postgres would write its local time into a
          // timestamp without zone, and drizzle reads it back as UTC (spec 025).
          importedAt: new Date(),
        })
        .returning({ id: nutritionDocuments.id });
      for (let i = 0; i < prepared.length; i += INSERT_BATCH) {
        const batch = prepared.slice(i, i + INSERT_BATCH).map(({ id: _id, ...row }) => ({
          ...row,
          documentId: doc.id,
        }));
        await tx.insert(nutritionItems).values(batch);
      }
      return doc.id;
    });
  }
}

/** Snapshot rows → table rows, with the normalised name and marks the matcher uses. */
export function prepareItems(snapshot: NutritionSnapshot): PreparedItem[] {
  return snapshot.items.map((it, index) => {
    const n = normalizeName(it.name);
    return {
      id: `snapshot-${index}`,
      section: it.section,
      name: it.name,
      normalizedName: n.normalized,
      cityMark: n.cityMark,
      sizeCm: n.sizeCm ?? sizeFromSection(it.section),
      inSet: n.inSet || /в сет/i.test(it.section),
      protein: String(it.protein),
      fat: String(it.fat),
      carbs: String(it.carbs),
      kcal: String(it.kcal),
      kj: it.kj == null ? null : String(it.kj),
      composition: it.composition,
      compositionComplete: isCompositionComplete(it.composition),
      netWeightG: it.net_weight_g,
      netWeightRaw: it.net_weight_raw,
      page: it.page,
    };
  });
}

/** "Пицца 30 см" sections hold rows whose names may omit the size. */
function sizeFromSection(section: string): number | null {
  const m = section.match(/(\d{2})\s*см/i);
  return m ? Number(m[1]) : null;
}

export function toMatchable(it: PreparedItem): MatchableItem {
  return {
    id: it.id,
    name: it.name,
    normalized: it.normalizedName,
    sizeCm: it.sizeCm ?? null,
    inSet: it.inSet ?? false,
    cityMark: it.cityMark ?? null,
  };
}

export function matchReport(
  prepared: PreparedItem[],
  aliases: Record<string, string | null>,
  catalog: string[],
  cityName: string | null,
): MatchReport {
  const matcher = new NutritionMatcher(prepared.map(toMatchable), aliases);
  const counts: Record<MatchMethod, number> = { exact: 0, fuzzy: 0, alias: 0, none: 0 };
  const fuzzyPairs: FuzzyPair[] = [];
  const unmatchedNames: string[] = [];
  let variants = 0;

  for (const name of catalog) {
    const r = matcher.match(name, { cityName });
    counts[r.method]++;
    if (r.method === 'none') unmatchedNames.push(name);
    if (r.method === 'fuzzy')
      fuzzyPairs.push({ product: name, item: r.items[0].name, score: r.score });
    if (r.items.length > 1) variants++;
  }

  return {
    cityName,
    products: catalog.length,
    exact: counts.exact,
    fuzzy: counts.fuzzy,
    alias: counts.alias,
    variants,
    unmatched: counts.none,
    fuzzyPairs,
    unmatchedNames,
  };
}

function sameAliases(a: Record<string, string | null>, b: Record<string, string | null>): boolean {
  const norm = (o: Record<string, string | null>) =>
    JSON.stringify(
      Object.keys(o ?? {})
        .sort()
        .map((k) => [k, o[k]]),
    );
  return norm(a) === norm(b);
}
