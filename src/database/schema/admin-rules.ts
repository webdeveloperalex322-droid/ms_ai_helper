import { pgTable, uuid, text, timestamp, jsonb, integer } from 'drizzle-orm/pg-core';

export const adminRules = pgTable('admin_rules', {
  id: uuid('id').primaryKey().defaultRandom(),
  rn: uuid('rn').notNull(),
  br: uuid('br'),
  target: text('target').notNull().default('WEB'),
  tone: text('tone'),
  maxCardsInResponse: integer('max_cards_in_response').default(5),
  maxSuggestionsOnScreen: integer('max_suggestions_on_screen').default(8),
  /** Answer of a suggestion with category groups (spec 029): sections shown and dishes per section. */
  minAnswerGroups: integer('min_answer_groups').default(4),
  maxAnswerGroups: integer('max_answer_groups').default(5),
  maxCardsPerGroup: integer('max_cards_per_group').default(6),
  bannedPhrases: jsonb('banned_phrases').$type<string[]>(),
  fallbackTemplates: jsonb('fallback_templates').$type<Record<string, string>>(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export type AdminRule = typeof adminRules.$inferSelect;
export type NewAdminRule = typeof adminRules.$inferInsert;
