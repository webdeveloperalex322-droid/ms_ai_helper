import { describe, expect, it } from 'vitest';
import { ANSWER_STYLE, buildKnowledgeAnswerMessages, buildRerankMessages } from '../llm-prompts';

describe('ANSWER_STYLE in guest-facing prompts (spec 022)', () => {
  const rerankSystem = buildRerankMessages({ user_request: '', constraints: {}, candidates: [] })[0]
    .content;
  const knowledgeSystem = buildKnowledgeAnswerMessages({ question: '', passages: [] })[0].content;

  it('is part of the product and the service prompts', () => {
    expect(rerankSystem).toContain(ANSWER_STYLE);
    expect(knowledgeSystem).toContain(ANSWER_STYLE);
  });

  it('keeps the existing hard rules', () => {
    expect(rerankSystem).toContain('Выбирай ТОЛЬКО из переданного списка кандидатов');
    expect(rerankSystem).toContain('Никогда не называй блюда безопасными');
    expect(rerankSystem).toContain('Верни ТОЛЬКО валидный JSON');
    expect(knowledgeSystem).toContain('Отвечай ТОЛЬКО по приведённым фрагментам');
    expect(knowledgeSystem).toContain('Верни ТОЛЬКО валидный JSON');
  });

  it('stays short', () => {
    expect(ANSWER_STYLE.length).toBeLessThan(800);
  });
});
