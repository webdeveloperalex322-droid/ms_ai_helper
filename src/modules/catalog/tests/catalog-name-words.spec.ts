import { describe, it, expect, vi } from 'vitest';
import { CatalogService } from '../services/catalog.service';

function makeDb(names: string[]) {
  const rows = names.map((name, i) => ({
    products: { id: `p${i}`, name, ingredients: null, allergens: null, tags: null },
    city_products: { price: '299', isAvailable: true, currency: 'RUB' },
  }));
  const where = vi.fn().mockResolvedValue(rows);
  const innerJoin2 = vi.fn().mockReturnValue({ where });
  const innerJoin1 = vi.fn().mockReturnValue({ innerJoin: innerJoin2 });
  const from = vi.fn().mockReturnValue({ innerJoin: innerJoin1 });
  return { select: vi.fn().mockReturnValue({ from }) };
}

async function names(menu: string[], nameWords?: string[]) {
  const service = new CatalogService(makeDb(menu) as any);
  const result = await service.findByCity('rn', 'br', 'WEB', { nameWords });
  return result.map((p) => p.name);
}

describe('CatalogService.findByCity — name words (spec 027)', () => {
  it('keeps dishes with a word of the name starting with a stem, any case, ё as е', async () => {
    const menu = [
      'Ролл Запечённый лосось',
      'Ролл Запеченная филадельфия',
      'Ролл Сумоку запеченный',
      'Ролл Филадельфия',
    ];
    expect(await names(menu, ['запеч'])).toEqual(menu.slice(0, 3));
  });

  it('accepts a stem written with ё', async () => {
    expect(await names(['Ролл Сумоку запеченный'], ['запечён'])).toEqual([
      'Ролл Сумоку запеченный',
    ]);
  });

  it('does not match inside a word', async () => {
    expect(await names(['Суп Мисо', 'Салат Чука', 'Ролл Капсуп'], ['суп'])).toEqual(['Суп Мисо']);
  });

  it('leaves a side of rice out of a soup group', async () => {
    expect(await names(['Суп Рамен', 'Гохан для супа'], ['суп'])).toEqual(['Суп Рамен']);
  });

  it('does not filter without name words', async () => {
    expect(await names(['Суп Мисо', 'Салат Чука'], [])).toEqual(['Суп Мисо', 'Салат Чука']);
    expect(await names(['Суп Мисо', 'Салат Чука'])).toEqual(['Суп Мисо', 'Салат Чука']);
  });
});
