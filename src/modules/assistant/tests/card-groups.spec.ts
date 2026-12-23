import { describe, expect, it } from 'vitest';
import { groupCards, OTHER_GROUP_NAME, type MenuSection } from '../services/card-groups';

const menu: MenuSection[] = [
  { category_id: 'C-ROLL', slug: 'rolly', name: 'Роллы', order_index: 2 },
  { category_id: 'C-SOUP', slug: 'supy', name: 'Супы', order_index: 5 },
  { category_id: 'C-SET', slug: 'sety', name: 'Сеты', order_index: 3 },
];

const section = (product_id: string, category_id: string | null, category_name: string | null) => ({
  product_id,
  category_id,
  category_name,
});

describe('groupCards', () => {
  it('splits cards by section in menu order, keeping the card order inside a group', () => {
    const groups = groupCards(
      ['soup1', 'roll1', 'set1', 'roll2'],
      [
        section('soup1', 'C-SOUP', 'Супы'),
        section('roll1', 'C-ROLL', 'Роллы'),
        section('set1', 'C-SET', 'Сеты'),
        section('roll2', 'C-ROLL', 'Роллы'),
      ],
      menu,
    );

    expect(groups).toEqual([
      { category_id: 'C-ROLL', name: 'Роллы', product_ids: ['roll1', 'roll2'] },
      { category_id: 'C-SET', name: 'Сеты', product_ids: ['set1'] },
      { category_id: 'C-SOUP', name: 'Супы', product_ids: ['soup1'] },
    ]);
  });

  it('matches a product to its section by slug as well as by id', () => {
    const groups = groupCards(['a'], [section('a', 'supy', null)], menu);
    expect(groups).toEqual([{ category_id: 'C-SOUP', name: 'Супы', product_ids: ['a'] }]);
  });

  it('links a subcategory id the menu lacks back to its section by the category name', () => {
    const groups = groupCards(
      ['r1', 'r2'],
      [section('r1', 'SUB-620E38C0', 'Роллы'), section('r2', 'SUB-4CAB8550', 'роллы')],
      menu,
    );
    expect(groups).toEqual([{ category_id: 'C-ROLL', name: 'Роллы', product_ids: ['r1', 'r2'] }]);
  });

  it('puts sections the menu does not know after the known ones, by the product category name', () => {
    const groups = groupCards(
      ['w1', 'r1', 'w2'],
      [section('w1', 'X-WOK', 'Вок'), section('r1', 'C-ROLL', null), section('w2', 'X-WOK', 'Вок')],
      menu,
    );

    expect(groups.map((g) => [g.name, g.product_ids])).toEqual([
      ['Роллы', ['r1']],
      ['Вок', ['w1', 'w2']],
    ]);
  });

  it('collects dishes without any section into a last "other" group', () => {
    const groups = groupCards(
      ['x', 'r1', 'y'],
      [section('x', null, null), section('r1', 'C-ROLL', 'Роллы')],
      menu,
    );

    expect(groups).toEqual([
      { category_id: 'C-ROLL', name: 'Роллы', product_ids: ['r1'] },
      { category_id: null, name: OTHER_GROUP_NAME, product_ids: ['x', 'y'] },
    ]);
  });

  it('keeps the order of first appearance when the menu has no order for the sections', () => {
    const groups = groupCards(
      ['s', 'r'],
      [section('s', 'C-SOUP', null), section('r', 'C-ROLL', null)],
      menu.map((m) => ({ ...m, order_index: null })),
    );
    expect(groups.map((g) => g.name)).toEqual(['Супы', 'Роллы']);
  });

  it('returns no groups for no cards', () => {
    expect(groupCards([], [], menu)).toEqual([]);
  });
});
