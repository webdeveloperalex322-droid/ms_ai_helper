import { pgTable, uuid, text, timestamp, jsonb, primaryKey } from 'drizzle-orm/pg-core';
import { assistantSuggestions } from './assistant-suggestions';

export interface CachedSuggestionAnswer {
  reply_text: string;
  /** Ids and reasons only: name, price and image are read from the catalogue on every answer. */
  selected: Array<{ product_id: string; reason: string }>;
  quick_replies: string[];
  /** Links of a service answer; product actions are rebuilt from the cards. */
  actions: any[];
  need_clarification: boolean;
  clarification_question: string | null;
}

/** The latest answer to a suggestion in a city (spec 020). */
export const suggestionAnswerCache = pgTable(
  'suggestion_answer_cache',
  {
    rn: uuid('rn').notNull(),
    br: uuid('br').notNull(),
    target: text('target').notNull(),
    suggestionId: uuid('suggestion_id')
      .notNull()
      .references(() => assistantSuggestions.id, { onDelete: 'cascade' }),
    /** Hash of everything the answer was built from; a different one makes the row stale. */
    fingerprint: text('fingerprint').notNull(),
    answer: jsonb('answer').notNull().$type<CachedSuggestionAnswer>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.rn, table.br, table.target, table.suggestionId] }),
  }),
);

export type SuggestionAnswerCacheRow = typeof suggestionAnswerCache.$inferSelect;
