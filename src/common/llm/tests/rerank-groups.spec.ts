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
