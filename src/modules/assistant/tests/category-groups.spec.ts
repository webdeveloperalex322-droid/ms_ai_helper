import { describe, it, expect } from 'vitest';
import {
  CategoryGroup,
  ensureGroupVariety,
  hotFoodGroups,
  interleaveGroups,
  parseCategoryGroups,
} from '../services/category-groups';

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);
const item = (id: string) => ({ id });

describe('parseCategoryGroups', () => {
  it('keeps groups with a label and a category or name words', () => {
    const groups = parseCategoryGroups({
      category_groups: [
        { label: 'супы', category: 'Супы и салаты', name_words: ['суп'] },
        { label: 'ВОК', category: 'ВОК' },
        { label: 'запечённые', name_words: ['запеч'] },
        { label: 'пустая' },
        { category: 'Закуски' },
        'мусор',
      ],
    });
    expect(groups.map((g) => g.label)).toEqual(['супы', 'ВОК', 'запечённые']);
  });

  it('returns an empty list when the payload has no groups', () => {
    expect(parseCategoryGroups({})).toEqual([]);
    expect(parseCategoryGroups(null)).toEqual([]);
    expect(parseCategoryGroups({ category_groups: 'x' })).toEqual([]);
  });

  it('drops blank name words', () => {
    const [group] = parseCategoryGroups({
      category_groups: [{ label: 'супы', name_words: [' суп ', '', 7] }],
    });
    expect(group.name_words).toEqual(['суп']);
  });
});

describe('interleaveGroups', () => {
  it('takes the groups in turn, so a big one cannot crowd the others out', () => {
    const result = interleaveGroups(
      [ids('roll', 25).map(item), ids('soup', 7).map(item), ids('wok', 16).map(item)],
      30,
      (c) => c.id,
    );
    expect(result).toHaveLength(30);
    const count = (p: string) => result.filter((r) => r.item.id.startsWith(p)).length;
    expect(count('roll')).toBe(12);
    expect(count('soup')).toBe(7);
    expect(count('wok')).toBe(11);
    expect(result.slice(0, 3).map((r) => r.item.id)).toEqual(['roll1', 'soup1', 'wok1']);
  });

  it('gives the places of an empty group to the others', () => {
    const result = interleaveGroups(
      [ids('a', 20).map(item), [], ids('b', 20).map(item)],
      30,
      (c) => c.id,
    );
    expect(result).toHaveLength(30);
    expect(result.filter((r) => r.group === 0)).toHaveLength(15);
    expect(result.filter((r) => r.group === 2)).toHaveLength(15);
  });

  it('counts a dish found in two groups once, for the first group', () => {
    const result = interleaveGroups(
      [
        [item('x'), item('a')],
        [item('x'), item('b')],
      ],
      30,
      (c) => c.id,
    );
    expect(result.map((r) => [r.item.id, r.group])).toEqual([
      ['x', 0],
      ['b', 1],
      ['a', 0],
    ]);
  });

  it('stops at the limit', () => {
    expect(interleaveGroups([ids('a', 5).map(item)], 3, (c) => c.id)).toHaveLength(3);
  });
});

describe('ensureGroupVariety', () => {
  const shortlist = [
    { product_id: 'r1', group: 'роллы' },
    { product_id: 's1', group: 'супы' },
    { product_id: 'r2', group: 'роллы' },
    { product_id: 'w1', group: 'ВОК' },
    { product_id: 'r3', group: 'роллы' },
  ];
  const pick = (...pids: string[]) => pids.map((product_id) => ({ product_id, reason: 'x' }));

  it('replaces the last pick with the best dish of another group when all come from one', () => {
    const result = ensureGroupVariety(pick('r1', 'r2', 'r3'), shortlist, 3);
    expect(result.map((s) => s.product_id)).toEqual(['r1', 'r2', 's1']);
  });

  it('adds the dish instead when there is a free place', () => {
    const result = ensureGroupVariety(pick('r1', 'r2'), shortlist, 5);
    expect(result.map((s) => s.product_id)).toEqual(['r1', 'r2', 's1']);
  });

  it('leaves a selection from two groups alone', () => {
    const selected = pick('r1', 'w1');
    expect(ensureGroupVariety(selected, shortlist, 5)).toBe(selected);
  });

  it('leaves the selection alone when the shortlist has one group or no groups', () => {
    const single = pick('r1', 'r2');
    expect(
      ensureGroupVariety(
        single,
        shortlist.filter((c) => c.group === 'роллы'),
        5,
      ),
    ).toBe(single);
    const plain = [{ product_id: 'r1' }, { product_id: 's1' }];
    expect(ensureGroupVariety(single, plain, 5)).toBe(single);
  });

  it('leaves an empty selection alone', () => {
    expect(ensureGroupVariety([], shortlist, 5)).toEqual([]);
  });

  it('gives the added dish a reason naming its group', () => {
    const [, , added] = ensureGroupVariety(pick('r1', 'r2'), shortlist, 5);
    expect(added.reason).toBe('супы');
  });
});

describe('presetTitle', () => {
  it('drops the emoji of a suggestion title', async () => {
    const { presetTitle } = await import('../services/assistant-orchestrator.service');
    expect(presetTitle('🍲 Добавь что-нибудь горячее')).toBe('Добавь что-нибудь горячее');
    expect(presetTitle('❤️ Для двоих')).toBe('Для двоих');
    expect(presetTitle('🍲')).toBeUndefined();
    expect(presetTitle(null)).toBeUndefined();
  });
});

describe('hotFoodGroups (spec 027, US4)', () => {
  const HOT: CategoryGroup[] = [
    { label: 'супы', category: 'Супы и салаты', name_words: ['суп'] },
    { label: 'ВОК', category: 'ВОК' },
    { label: 'горячие закуски', category: 'Закуски' },
    { label: 'запечённые роллы', category: 'Роллы и суши', name_words: ['запеч'] },
  ];
  const labels = (message: string) => hotFoodGroups(message, HOT)?.map((g) => g.label) ?? null;

  it.each(['Роллы с лососем', 'Что есть без глютена?', 'Горячая линия поддержки работает?'])(
    'is not a request for hot food: %s',
    (message) => {
      expect(labels(message)).toBeNull();
    },
  );

  it.each([
    '🍲 Добавь что-нибудь горячее',
    'Хочу горячего',
    'горячие блюда есть?',
    'Что-нибудь горяченькое',
    'Покажи горячее до 500 рублей без рыбы',
  ])('takes every group for a plain request: %s', (message) => {
    expect(labels(message)).toEqual(['супы', 'ВОК', 'горячие закуски', 'запечённые роллы']);
  });

  it.each([
    ['Покажи что-нибудь горячее, но без супов', ['ВОК', 'горячие закуски', 'запечённые роллы']],
    ['горячее кроме вока', ['супы', 'горячие закуски', 'запечённые роллы']],
    ['Горячее, но не хочу роллы', ['супы', 'ВОК', 'горячие закуски']],
    ['горячее, только не закуски', ['супы', 'ВОК', 'запечённые роллы']],
    ['горячее без супа и вока', ['горячие закуски', 'запечённые роллы']],
  ])('drops the groups the guest refused: %s', (message, expected) => {
    expect(labels(message)).toEqual(expected);
  });

  it.each([
    ['Хочу горячий суп', ['супы']],
    ['горячее, только вок', ['ВОК']],
    ['Горячие роллы посоветуй', ['запечённые роллы']],
    ['горячие закуски', ['горячие закуски']],
    ['горячий суп или вок, но не роллы', ['супы', 'ВОК']],
  ])('keeps only the groups the guest named: %s', (message, expected) => {
    expect(labels(message)).toEqual(expected);
  });

  it('leaves nothing when every group is refused', () => {
    expect(labels('горячее, но без супов, вока, закусок и роллов')).toEqual([]);
  });
});
