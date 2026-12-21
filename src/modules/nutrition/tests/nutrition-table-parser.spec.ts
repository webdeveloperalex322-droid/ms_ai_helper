import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import {
  parseNutritionTable,
  splitColumn,
  splitLocalNames,
  toNumber,
} from '../pdf/nutrition-table-parser';
import type { PdfTextItem } from '../pdf/pdf-text-source';

/** Text items of pages 2, 3, 4, 29, 34, 43, 44, 55, 61, 75, 76 of the 2024-01-17 PDF. */
const sample: PdfTextItem[] = JSON.parse(
  readFileSync(resolve(__dirname, 'fixtures/pages-sample.json'), 'utf-8'),
);
const parsed = parseNutritionTable(sample);
const byName = (name: string) => parsed.items.filter((i) => i.name === name);

describe('parseNutritionTable on sample pages', () => {
  it('reads a plain row with all columns', () => {
    const [soup] = byName('Суп Том Ям');
    expect(soup).toMatchObject({
      page: 61,
      section: 'Горячие закуски, супы',
      protein: 4,
      fat: 5,
      carbs: 4,
      kcal: 74,
      kj: 309.8,
      net_weight_g: 300,
    });
    expect(soup.composition).toMatch(/^бульон \(вода, кокосовое молоко/);
  });

  it('keeps the nested composition, glutamate included', () => {
    expect(byName('Суп Рамен')[0].composition).toContain('глутамат натрия');
  });

  it('reads a lowercase header with different column positions (page 2)', () => {
    expect(parsed.items.filter((i) => i.page === 2).length).toBeGreaterThan(0);
    expect(parsed.items.find((i) => i.page === 2)!.section).toBe('Сеты');
  });

  it('carries the column layout over to a page without a header (page 34)', () => {
    const row = parsed.items.find((i) => i.page === 34)!;
    expect(row.name).toBe('Чебурашка');
    expect(row).toMatchObject({ protein: 8, fat: 13, carbs: 45 });
    expect(row.section).toBe('Горячие роллы (запеченные и обжаренные во фритюре)');
  });

  it('does not take the storage note into names', () => {
    for (const it of parsed.items) {
      expect(it.name).not.toMatch(/употребить|получения|Условия/);
      expect(it.composition).not.toMatch(/Условия хранения/);
    }
  });

  it('reads a composite net weight', () => {
    const [poke] = byName('ПОКЕ с лососем СМ');
    expect(poke.net_weight_raw).toBe('285/10/30');
    expect(poke.net_weight_g).toBe(285);
  });

  it('splits a continuous composition column by row (page 55)', () => {
    const [chicken] = byName('Суши-пицца с курицей');
    const [salmon] = byName('Суши-пицца с лососем');
    expect(chicken.composition.endsWith('кунжут, водоросли нори')).toBe(true);
    expect(salmon.composition.startsWith('Рис заправл.')).toBe(true);
    expect(salmon.composition).not.toMatch(/^сорбат/);
    // No weight column values on this page.
    expect(salmon.net_weight_g).toBeNull();
  });

  it('keeps the section title out of the first name on a headerless page (page 44)', () => {
    const first = parsed.items.filter((i) => i.page === 44)[0];
    expect(first.name).toBe('Гранж в сет СМ');
    expect(first.section).toBe('Роллы в сет');
  });

  it('splits the local sets cell into dishes with their cities', () => {
    const names = parsed.items.filter((i) => i.page === 4).map((i) => i.name);
    expect(names).toContain('Сет Белые ночи № 1');
    expect(names).toContain('Вместо шашлыков (Лобня, Рыбинск, Одинцово)');
    expect(names).toContain('Звездный Мегаполис (Красногорск)');
    expect(parsed.items.find((i) => i.name === 'Сет Самара-городок (Самара)')).toBeDefined();
  });

  it('skips nothing on the sample pages', () => {
    expect(parsed.skipped).toEqual([]);
  });
});

describe('parser helpers', () => {
  it('reads Russian decimals and doubled separators', () => {
    expect(toNumber('5,7')).toBe(5.7);
    expect(toNumber('243,.2')).toBe(243.2);
  });

  it('splits local set names outside brackets only', () => {
    expect(
      splitLocalNames([
        'Сет № 1 Сет Самара-городок',
        '(Самара)',
        'Мой любимый Курск, Мой',
        'Смоленск',
      ]),
    ).toEqual(['Сет № 1', 'Сет Самара-городок (Самара)', 'Мой любимый Курск', 'Мой Смоленск']);
    expect(splitLocalNames(['Сет Белые ночи № 2', 'Вместо шашлыков (Лобня,', 'Одинцово)'])).toEqual(
      ['Сет Белые ночи № 2', 'Вместо шашлыков (Лобня, Одинцово)'],
    );
    expect(splitLocalNames(['Народный (Москва, Химки,', 'Реутов)'])).toEqual([
      'Народный (Москва, Химки, Реутов)',
    ]);
  });

  it('does not cut a block inside a bracket', () => {
    const line = (y: number, str: string): PdfTextItem => ({ page: 1, x: 400, y, str });
    const lines = [
      line(300, 'рис (рис,'),
      line(285, 'уксус)'),
      line(270, 'лосось'),
      line(255, 'краб (краб,'),
      line(240, 'соль)'),
    ];
    const [first, second] = splitColumn(lines, [285, 247], [0, 1, 2]);
    expect(first.map((l) => l.str)).toEqual(['рис (рис,', 'уксус)', 'лосось']);
    expect(second.map((l) => l.str)).toEqual(['краб (краб,', 'соль)']);
  });
});

const REAL_PDF = resolve(__dirname, '../../../../data/nutrition/consumer-info-2024-01-17.pdf');

describe.skipIf(!existsSync(REAL_PDF))('parseNutritionTable on the real document', () => {
  it('reads at least 95% of rows, Том Ям at 74 kcal', async () => {
    const { loadPdfTextItems } = await import('../pdf/pdf-text-source');
    const items = await loadPdfTextItems(new Uint8Array(readFileSync(REAL_PDF)));
    const result = parseNutritionTable(items);
    expect(result.items.length).toBeGreaterThanOrEqual(213);
    expect(result.skipped.length / (result.items.length + result.skipped.length)).toBeLessThan(
      0.05,
    );
    expect(result.items.find((i) => i.name === 'Суп Том Ям')!.kcal).toBe(74);
    expect(Object.keys(result.sections)).toContain('Пицца 35 см');
  }, 60_000);
});
