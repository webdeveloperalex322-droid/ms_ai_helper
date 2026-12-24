import { describe, it, expect } from 'vitest';
import {
  CategoryGroup,
  applyGroupLimits,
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

describe('applyGroupLimits', () => {
  // Shortlist order is the search rank within the interleaved groups.
  const shortlist = [
    { product_id: 'r1', group: 'роллы' },
    { product_id: 's1', group: 'супы' },
    { product_id: 'w1', group: 'ВОК' },
    { product_id: 'k1', group: 'закуски' },
    { product_id: 'p1', group: 'пицца' },
    { product_id: 'c1', group: 'сеты' },
    { product_id: 'r2', group: 'роллы' },
    { product_id: 's2', group: 'супы' },
    { product_id: 'w2', group: 'ВОК' },
    { product_id: 'r3', group: 'роллы' },
    { product_id: 'r4', group: 'роллы' },
  ];
  const limits = { minGroups: 4, maxGroups: 5, perGroup: 2 };
  const pick = (...pids: string[]) => pids.map((product_id) => ({ product_id, reason: 'x' }));
  const ids = (list: Array<{ product_id: string }>) => list.map((s) => s.product_id);

  it('adds groups by shortlist rank up to the minimum and fills every group', () => {
    expect(ids(applyGroupLimits(pick('w2', 'r3'), shortlist, limits))).toEqual([
      'w2',
      'w1', // ВОК: the model's pick first, then the best by search
      'r3',
      'r1',
      's1',
      's2',
      'k1',
    ]);
  });

  it('keeps the first picks of the model within a group', () => {
    const result = ids(
      applyGroupLimits(pick('r4', 'r3', 'r2', 's1', 'w1', 'k1'), shortlist, limits),
    );
    expect(result.slice(0, 2)).toEqual(['r4', 'r3']);
    expect(result).not.toContain('r2');
  });

  it('drops groups past the maximum, keeping the ones the model put first', () => {
    const result = applyGroupLimits(pick('c1', 'p1', 'k1', 'w1', 's1', 'r1'), shortlist, {
      minGroups: 4,
      maxGroups: 5,
      perGroup: 1,
    });
    expect(ids(result)).toEqual(['c1', 'p1', 'k1', 'w1', 's1']);
  });

  it('never repeats a dish', () => {
    const result = ids(
      applyGroupLimits(pick('r1', 'r1', 's1'), shortlist, { ...limits, perGroup: 6 }),
    );
    expect(new Set(result).size).toBe(result.length);
  });

  it('shows as many groups as the shortlist has', () => {
    const two = shortlist.filter((c) => c.group === 'роллы' || c.group === 'супы');
    expect(ids(applyGroupLimits(pick('r1'), two, limits))).toEqual(['r1', 'r2', 's1', 's2']);
  });

  it('caps the minimum at the maximum', () => {
    const result = applyGroupLimits(pick('r1'), shortlist, {
      minGroups: 4,
      maxGroups: 2,
      perGroup: 1,
    });
    expect(ids(result)).toEqual(['r1', 's1']);
  });

  it('leaves the selection alone without groups or without picks', () => {
    const plain = [{ product_id: 'r1' }, { product_id: 's1' }];
    const selected = pick('r1');
    expect(applyGroupLimits(selected, plain, limits)).toBe(selected);
    expect(applyGroupLimits([], shortlist, limits)).toEqual([]);
  });

  it('gives an added dish a reason naming its group', () => {
    const added = applyGroupLimits(pick('r1'), shortlist, limits).find(
      (s) => s.product_id === 's1',
    );
    expect(added?.reason).toBe('супы');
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
