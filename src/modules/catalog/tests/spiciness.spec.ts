import { describe, expect, it } from 'vitest';
import { CatalogService } from '../services/catalog.service';
import { isSpicy, mayBeSpicy } from '../spiciness';

const dish = (name: string, ingredients: string[], price: string, categoryName = 'Меню') => ({
  products: { id: name, name, ingredients, categoryName, tags: null, calories: '100' },
  city_products: { price },
});

/** Dishes as the Tyumen catalog stores them. */
const MENU = [
  dish('Васаби', ['Острая японская приправа'], '39', 'Дополнительно'),
  dish('Гохан для супа', ['Рис гохан.'], '69'),
  dish('Гункан Сырный', ['Крем чиз', 'рис'], '89'),
  dish('Ролл Мидии яки хот (мини)', ['Мидии', 'яки соус', 'унаги соус'], '239'),
  dish('Ролл Острый с курицей', ['курица', 'спайси соус'], '299'),
  dish('Мини ролл с беконом', ['Бекон', 'спайси соус'], '159'),
];

function catalog(menu = MENU) {
  const query = (rows: unknown[]) => {
    const self: any = { from: () => self, innerJoin: () => self, where: async () => rows };
    return self;
  };
  // With explicit columns it is the lookup of set compositions, which reads products alone.
  return new CatalogService({
    select: (columns?: object) => query(columns ? menu.map((row) => row.products) : menu),
  } as any);
}
const names = (list: Array<{ name: string }>) => list.map((p) => p.name);

describe('isSpicy', () => {
  it.each([
    ['Ролл Острый с курицей', []],
    ['Мини ролл с беконом', ['спайси соус']],
    ['Вок Перечная говядина', []],
    ['Вок Говядина', ['перец халапеньо']],
    ['Суп Том Ям классический', ['бульон том ям']],
  ])('%s is spicy', (name, ingredients) => {
    expect(isSpicy({ name, ingredients })).toBe(true);
  });

  it.each([
    ['Ролл Мидии яки хот (мини)', ['Мидии', 'яки соус']],
    ['Ролл Чикен фри хот запеченный', ['курица', 'болгарский перец']],
    ['Трайфл с лососем', ['рисовые шарики (том ям)']],
    ['Вок с курицей', ['чили сладкий соус']],
    ['Ролл без состава', null],
  ])('%s is not', (name, ingredients) => {
    expect(isSpicy({ name, ingredients })).toBe(false);
  });
});

describe('mayBeSpicy', () => {
  it('is stricter than isSpicy for a guest who avoids heat', () => {
    for (const ingredient of ['лава соус', 'чили сладкий соус', 'рисовые шарики (том ям)']) {
      const roll = { name: 'Ролл', ingredients: [ingredient] };
      expect([isSpicy(roll), mayBeSpicy(roll)]).toEqual([false, true]);
    }
    expect(mayBeSpicy({ name: 'Ролл Мидии яки хот', ingredients: ['унаги соус'] })).toBe(false);
  });
});

describe('CatalogService.findByCity', () => {
  it('drops spicy dishes and sets with a spicy roll inside', async () => {
    const found = await catalog([
      ...MENU,
      dish('Сет Бекон', ['Мини ролл с беконом (8 шт.)'], '900'),
      dish('Сет Сырный', ['Гункан Сырный (8 шт.)'], '900'),
    ]).findByCity('rn', 'br', 'WEB', { spicy: false });

    expect(names(found)).toEqual([
      'Гохан для супа',
      'Гункан Сырный',
      'Ролл Мидии яки хот (мини)',
      'Сет Сырный',
    ]);
  });

  it('returns only spicy dishes when asked for them, without the condiments', async () => {
    const found = await catalog().findByCity('rn', 'br', 'WEB', { spicy: true });

    expect(names(found)).toEqual(['Ролл Острый с курицей', 'Мини ролл с беконом']);
  });

  it('does not call a side of rice the cheapest dish, even within the soups', async () => {
    const all = await catalog().findByCity('rn', 'br', 'WEB', { sort: 'price' });
    const soups = await catalog().findByCity('rn', 'br', 'WEB', {
      sort: 'price',
      categorySlugs: ['supy'],
    });

    expect(names(all)[0]).toBe('Гункан Сырный');
    expect(names(soups)).not.toContain('Гохан для супа');
  });
});
