import { describe, it, expect } from 'vitest';
import { buildRerankMessages } from '@/common/llm/llm-prompts';
import type { ProductCandidate } from '@/modules/assistant/providers/llm.provider.interface';

const base: ProductCandidate = {
  product_id: 'p1',
  name: 'Суп Том Ям',
  price: 459,
  currency: 'RUB',
  calories: 81,
};

const userContent = (candidates: ProductCandidate[], request: string, constraints = {}) =>
  buildRerankMessages({ user_request: request, constraints, candidates })[1].content;
const system = (candidates: ProductCandidate[], request: string) =>
  buildRerankMessages({ user_request: request, constraints: {}, candidates })[0].content;

describe('rerank prompt with nutrition (spec 024)', () => {
  const withNutrition: ProductCandidate = {
    ...base,
    nutrition: {
      source: 'reference',
      variants: [
        {
          kcal: 74,
          protein: 5.7,
          fat: 3.2,
          carbs: 4.5,
          net_weight_g: 350,
          composition: 'бульон, креветка',
          composition_complete: false,
        },
      ],
    },
  };

  it('shows the nutrition block instead of catalogue calories', () => {
    const text = userContent([withNutrition], 'сколько калорий в Том Яме');
    expect(text).toContain('nutrition(source=reference)');
    expect(text).toContain('kcal=74, p=5.7, f=3.2, c=4.5, weight=350 г');
    expect(text).toContain('composition=бульон, креветка');
    expect(text).toContain('composition_complete=false');
    expect(text).not.toContain('calories=81');
  });

  it('adds the nutrition rules only when a candidate has figures', () => {
    expect(system([withNutrition], 'сколько калорий')).toContain(
      'Цифры и состав называй только из nutrition',
    );
    expect(system([base], 'сколько калорий')).not.toContain('nutrition');
  });

  it('without nutrition keeps the withCalories rule', () => {
    expect(userContent([base], 'сколько калорий в Том Яме')).toContain('calories=81');
    expect(userContent([base], 'хочу суп')).not.toContain('calories=81');
    expect(userContent([base], 'лёгкое', { calories_max: 300 })).toContain('calories=81');
  });
});
