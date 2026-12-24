import { describe, it, expect } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import { SuggestionAnswerCacheService } from '../services/suggestion-answer-cache.service';

describe('suggestion answer cache: rules state (spec 029, FR-013)', () => {
  it('changes with the limits of a grouped answer', () => {
    const service = new SuggestionAnswerCacheService({} as any, { get: () => undefined } as any);
    const query = new PgDialect().sqlToQuery(
      (service as any).rulesState({ rn: 'rn', br: 'br', target: 'WEB' }),
    );
    for (const column of ['min_answer_groups', 'max_answer_groups', 'max_cards_per_group']) {
      expect(query.sql).toContain(`r.${column}`);
    }
  });
});
