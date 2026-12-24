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

describe('rerank prompt: no invented facts about dishes (spec 027)', () => {
  const system = buildRerankMessages({ user_request: '', constraints: {}, candidates: [] })[0]
    .content;

  it('forbids claims about the temperature a dish arrives at and about cooking', () => {
    expect(system).toMatch(/температур/);
    expect(system).toMatch(/приготовлен/);
    expect(system).toMatch(/названи[ия] и состав/);
  });

  it('forbids saying the menu lacks dishes the guest did not ask about', () => {
    expect(system).toMatch(/не пиши, что каких-то блюд нет/i);
  });

  it('keeps the menu wording instead of a selection', () => {
    expect(system).toMatch(/подборк/);
  });
});

describe('rerank prompt: the text does not retell the cards (2026-12-24)', () => {
  const system = buildRerankMessages({ user_request: '', constraints: {}, candidates: [] })[0]
    .content;

  it('tells the model the cards already carry name, price and composition', () => {
    expect(system).toMatch(/карточками с названием, ценой и\s+составом/);
    expect(system).toMatch(/не пиши цены, состав и список блюд/i);
  });

  it('asks for what the dishes share instead of a list', () => {
    expect(system).toMatch(/что объединяет выбранные блюда/);
  });

  it('keeps preset numbers the guest never typed out of the text', () => {
    expect(system).toMatch(/число людей и бюджет/i);
  });

  it('no longer reads as an order to write prices', () => {
    expect(system).not.toMatch(/Цены пиши со знаком/);
  });
});
