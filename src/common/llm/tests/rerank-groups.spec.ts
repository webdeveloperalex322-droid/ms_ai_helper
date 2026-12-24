import { describe, it, expect } from 'vitest';
import { buildRerankMessages } from '@/common/llm/llm-prompts';
import type { ProductCandidate } from '@/modules/assistant/providers/llm.provider.interface';

const dish = (name: string, group?: string): ProductCandidate => ({
  product_id: name,
  name,
  price: 300,
  currency: 'RUB',
  ...(group ? { group } : {}),
});

const messages = (candidates: ProductCandidate[]) =>
  buildRerankMessages({ user_request: 'Добавь что-нибудь горячее', constraints: {}, candidates });

describe('rerank prompt: groups of a suggestion (spec 027)', () => {
  it('shows the group of each candidate and asks for dishes of different groups', () => {
    const [system, user] = messages([dish('Суп Мисо', 'супы'), dish('Вок Курица', 'ВОК')]);
    expect(user.content).toContain('group=супы');
    expect(user.content).toContain('group=ВОК');
    expect(system.content).toContain('group');
    expect(system.content).toMatch(/из разных групп/);
  });

  it('says nothing about groups without them', () => {
    const [system, user] = messages([dish('Суп Мисо'), dish('Вок Курица')]);
    expect(user.content).not.toContain('group=');
    expect(system.content).not.toMatch(/из разных групп/);
  });
});

describe('rerank prompt: group limits (spec 029)', () => {
  it('names the number of groups and dishes per group when limits are given', () => {
    const [system] = buildRerankMessages({
      user_request: 'Что заказать до 1000 ₽?',
      constraints: {},
      candidates: [dish('Суп Мисо', 'супы'), dish('Вок Курица', 'ВОК')],
      group_limits: { minGroups: 4, maxGroups: 5, perGroup: 6 },
    });
    expect(system.content).toMatch(/от 4 до 5 групп/);
    expect(system.content).toMatch(/не больше 6 блюд из одной группы/);
  });
});
