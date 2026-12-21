import { describe, expect, it } from 'vitest';
import { NutritionMatcher, type MatchableItem } from '../nutrition-matcher';
import { normalizeName } from '../name-normalizer';

let seq = 0;
function item(name: string): MatchableItem {
  const n = normalizeName(name);
  return {
    id: `i${++seq}`,
    name,
    normalized: n.normalized,
    sizeCm: n.sizeCm,
    inSet: n.inSet,
    cityMark: n.cityMark,
  };
}

const ITEMS = [
  item('Филадельфия сяке'),
  item('Гункан Сырный СМ'),
  item('Цезарь роль запеченный'),
  item('Запеченный Ролл с острым лососем'),
  item('Пицца Арабская 23 см'),
  item('Пицца Арабская 30 см'),
  item('Пицца Арабская 35 см'),
  item('Сет Любимый'),
  item('Сет Любимый (Самара)'),
  item('Сет Только Самара (Самара)'),
  item('Чеддер в сет СМ'),
  item('Краб фри темпура'),
  item('Суп Том Ям'),
];

const matcher = new NutritionMatcher(ITEMS, {});

describe('NutritionMatcher', () => {
  it('matches exactly after normalisation', () => {
    const r = matcher.match('Ролл Филадельфия сяке');
    expect(r.method).toBe('exact');
    expect(r.items.map((i) => i.name)).toEqual(['Филадельфия сяке']);
  });

  it('matches "classic" catalogue names exactly', () => {
    expect(matcher.match('Суп Том Ям классический').method).toBe('exact');
  });

  it('allows one typo in a word of four letters or more', () => {
    const r = matcher.match('Цезарь ролл запеченный');
    expect(r.method).toBe('fuzzy');
    expect(r.items[0].name).toBe('Цезарь роль запеченный');
  });

  it('refuses a pair that only shares some words', () => {
    expect(matcher.match('Ролл Нежный с лососем запеченный').method).toBe('none');
    expect(matcher.match('Онигири с лососем').method).toBe('none');
  });

  it('returns all size variants, or the size asked for', () => {
    expect(matcher.match('Пицца Арабская').items.map((i) => i.sizeCm)).toEqual([23, 30, 35]);
    expect(matcher.match('Пицца Арабская 30 см').items.map((i) => i.sizeCm)).toEqual([30]);
    expect(
      matcher
        .match('Пицца Арабская', { question: 'сколько калорий в арабской 35 см' })
        .items.map((i) => i.sizeCm),
    ).toEqual([35]);
  });

  it('uses a city row only for its own city', () => {
    expect(matcher.match('Сет Любимый', { cityName: 'Самара' }).items[0].name).toBe(
      'Сет Любимый (Самара)',
    );
    expect(matcher.match('Сет Любимый', { cityName: 'Тюмень' }).items[0].name).toBe('Сет Любимый');
    expect(matcher.match('Сет Только Самара', { cityName: 'Тюмень' }).method).toBe('none');
  });

  it('falls back to the "в сет" row when there is no standalone one', () => {
    const r = matcher.match('Ролл Чеддер');
    expect(r.method).toBe('exact');
    expect(r.items[0].inSet).toBe(true);
  });

  it('gives aliases priority and lets null forbid a pair', () => {
    const m = new NutritionMatcher(ITEMS, {
      'Ролл Краб фри темпура': null,
      'Ролл Особый': 'Филадельфия сяке',
    });
    expect(m.match('Ролл Краб фри темпура').method).toBe('none');
    const r = m.match('Ролл Особый');
    expect(r.method).toBe('alias');
    expect(r.items[0].name).toBe('Филадельфия сяке');
  });

  it('matches the "Ролл" prefix variant as exact', () => {
    expect(matcher.match('Ролл Краб фри темпура').method).toBe('exact');
  });

  it('returns none for an empty index', () => {
    expect(new NutritionMatcher([], {}).match('Ролл Филадельфия').method).toBe('none');
  });
});
