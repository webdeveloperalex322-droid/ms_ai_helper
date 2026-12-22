import { describe, it, expect } from 'vitest';
import { buildRerankMessages } from '@/common/llm/llm-prompts';
import type { ProductCandidate } from '@/modules/assistant/providers/llm.provider.interface';

const lava: ProductCandidate = {
  product_id: 'p1',
  name: 'Ролл Лава с крабом',
  price: 289,
  currency: 'RUB',
  weight: 220,
};

const messages = (candidates: ProductCandidate[], request: string) =>
  buildRerankMessages({ user_request: request, constraints: {}, candidates });

describe('rerank prompt: catalogue weight', () => {
  it.each([
    'Что сытнее Филадельфия или Ролл с крабом ? Сравни по весу и цене',
    'сколько весит Лава с крабом',
    'какой ролл больше по граммам',
    'что посытнее до 400 рублей',
    'какая порция больше',
  ])('sends weight when asked: %s', (request) => {
    const [system, user] = messages([lava], request);
    expect(user.content).toContain('weight=220 г');
    expect(system.content).toContain('weight — вес порции');
  });

  it.each(['хочу ролл с крабом', 'что-нибудь весёлое на вечеринку', 'покажи весь сет'])(
    'keeps weight out otherwise: %s',
    (request) => {
      const [system, user] = messages([lava], request);
      expect(user.content).not.toContain('weight=');
      expect(system.content).not.toContain('weight — вес порции');
    },
  );

  it('a candidate without weight gets no weight field', () => {
    const [, user] = messages([{ ...lava, weight: undefined }], 'сравни по весу');
    expect(user.content).not.toContain('weight=');
  });

  it('with nutrition the weight comes only from the reference', () => {
    const withNutrition: ProductCandidate = {
      ...lava,
      nutrition: { source: 'reference', variants: [{ kcal: 210, net_weight_g: 200 }] },
    };
    const [, user] = messages([withNutrition], 'сколько весит Лава с крабом');
    expect(user.content).toContain('weight=200 г');
    expect(user.content).not.toContain('weight=220 г');
  });
});
