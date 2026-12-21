import {
  pgTable,
  uuid,
  text,
  timestamp,
  jsonb,
  numeric,
  integer,
  boolean,
  date,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

/**
 * One loaded version of the network's "Информация для потребителя" document
 * (calories, macros and composition of every dish, spec 024). A network has at
 * most one active document; a new import replaces the old one in a transaction.
 */
export const nutritionDocuments = pgTable(
  'nutrition_documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    rn: uuid('rn').notNull(),
    title: text('title').notNull(),
    sourceUrl: text('source_url').notNull(),
    /** The date the figures are valid for, shown to the guest. */
    documentDate: date('document_date', { mode: 'string' }).notNull(),
    fileHash: text('file_hash').notNull(),
    itemsCount: integer('items_count').notNull(),
    /** Manual catalogue-name → document-name pairs; null forbids a pair. */
    aliases: jsonb('aliases').$type<Record<string, string | null>>().notNull().default({}),
    isActive: boolean('is_active').notNull().default(true),
    importedAt: timestamp('imported_at').notNull().defaultNow(),
  },
  (table) => ({
    rnActiveUniq: uniqueIndex('nutrition_documents_rn_active_uniq')
      .on(table.rn)
      .where(sql`${table.isActive}`),
  }),
);

/** One row of the document table: values per 100 g, full composition, net weight. */
export const nutritionItems = pgTable(
  'nutrition_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => nutritionDocuments.id, { onDelete: 'cascade' }),
    section: text('section').notNull(),
    name: text('name').notNull(),
    normalizedName: text('normalized_name').notNull(),
    cityMark: text('city_mark'),
    sizeCm: integer('size_cm'),
    inSet: boolean('in_set').notNull().default(false),
    protein: numeric('protein', { precision: 6, scale: 2 }).notNull(),
    fat: numeric('fat', { precision: 6, scale: 2 }).notNull(),
    carbs: numeric('carbs', { precision: 6, scale: 2 }).notNull(),
    kcal: numeric('kcal', { precision: 7, scale: 2 }).notNull(),
    kj: numeric('kj', { precision: 8, scale: 2 }),
    composition: text('composition').notNull(),
    /** False when the PDF cut the text at the cell edge (unbalanced brackets): absence proves nothing. */
    compositionComplete: boolean('composition_complete').notNull().default(true),
    netWeightG: integer('net_weight_g'),
    netWeightRaw: text('net_weight_raw'),
    page: integer('page').notNull(),
  },
  (table) => ({
    docNameIdx: index('idx_nutrition_items_doc_name').on(table.documentId, table.normalizedName),
  }),
);

export type NutritionDocument = typeof nutritionDocuments.$inferSelect;
export type NewNutritionDocument = typeof nutritionDocuments.$inferInsert;
export type NutritionItemRow = typeof nutritionItems.$inferSelect;
export type NewNutritionItemRow = typeof nutritionItems.$inferInsert;
