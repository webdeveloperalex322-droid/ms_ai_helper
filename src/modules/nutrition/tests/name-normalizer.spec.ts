import { describe, expect, it } from 'vitest';
import { normalizeName } from '../name-normalizer';

describe('normalizeName', () => {
  it('drops the СМ / РФ suffixes with Cyrillic-safe word boundaries', () => {
    expect(normalizeName('Гункан Сырный СМ').normalized).toBe('гункан сырный');
    expect(normalizeName('Мисо суп РФ').normalized).toBe('мисо суп');
    // "смесь" must survive: the suffix is a whole word only.
    expect(normalizeName('Рис смесь').normalized).toBe('рис смесь');
  });

  it('strips category prefixes the catalogue adds', () => {
    expect(normalizeName('Ролл Филадельфия сяке').normalized).toBe(
      normalizeName('Филадельфия сяке').normalized,
    );
    expect(normalizeName('Вок Курица терияки').normalized).toBe('курица терияки');
    expect(normalizeName('Суп Мисо сливочный с лососем').normalized).toBe(
      normalizeName('Мисо сливочный с лососем СМ').normalized,
    );
  });

  it('keeps a lone category word', () => {
    expect(normalizeName('Салат').normalized).toBe('салат');
  });

  it('drops the "classic" tail', () => {
    expect(normalizeName('Суп Том Ям классический').normalized).toBe(
      normalizeName('Суп Том Ям').normalized,
    );
  });

  it('reads the pizza size out of the name', () => {
    const r = normalizeName('Пицца Арабская 30 см');
    expect(r.normalized).toBe('пицца арабская');
    expect(r.sizeCm).toBe(30);
  });

  it('marks "в сет" rows', () => {
    const r = normalizeName('Оушен темпурас в сет РФ');
    expect(r.inSet).toBe(true);
    expect(r.normalized).toBe('оушен темпурас');
  });

  it('reads a city mark from brackets, also a broken one', () => {
    expect(normalizeName('Сет Любимый (Самара)').cityMark).toBe('самара');
    expect(normalizeName('Сет Любимый (Самара)').normalized).toBe('любимый');
    expect(normalizeName('Сет Мой Химки)').cityMark).toBe('химки');
  });

  it('keeps "(мини)" as part of the name, not as a city', () => {
    const r = normalizeName('Ролл Сяке лайт темпура (мини)');
    expect(r.cityMark).toBeNull();
    expect(r.normalized).toBe('сяке лайт темпура мини');
  });

  it('notes a piece count and leaves it out of the name', () => {
    const r = normalizeName('Креветки панко 6шт');
    expect(r.pieces).toBe(6);
    expect(r.normalized).toBe('креветки панко');
  });

  it('folds ё, quotes, № and hyphens', () => {
    expect(normalizeName('Зелёный «вайб» №1 мини-ролл').normalized).toBe(
      'зеленый вайб 1 мини ролл',
    );
  });
});
