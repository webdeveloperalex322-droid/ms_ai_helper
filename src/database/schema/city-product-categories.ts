import { pgTable, uuid, text, timestamp, unique, index } from 'drizzle-orm/pg-core';
import { products } from './products';

/**
 * Every category a product is listed under in a given city. The product row itself keeps a
 * single category, while the catalogue shows e.g. nuggets both in snacks and in the kids menu.
 */
export const cityProductCategories = pgTable(
  'city_product_categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    rn: uuid('rn').notNull(),
    br: uuid('br').notNull(),
    target: text('target').notNull(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    categorySlug: text('category_slug').notNull(),
    importedAt: timestamp('imported_at').notNull().defaultNow(),
  },
  (table) => ({
    linkUniq: unique('city_product_categories_uniq').on(
      table.rn,
      table.br,
      table.target,
      table.productId,
      table.categorySlug,
    ),
    lookupIdx: index('idx_city_product_categories_lookup').on(
      table.rn,
      table.br,
      table.target,
      table.categorySlug,
    ),
  }),
);

export type CityProductCategory = typeof cityProductCategories.$inferSelect;
export type NewCityProductCategory = typeof cityProductCategories.$inferInsert;
