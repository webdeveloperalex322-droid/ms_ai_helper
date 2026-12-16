import { describe, it, expect } from 'vitest';
import {
  buildCompositionIndex,
  hasCompositeEntry,
  isRecognisedExclusion,
  violatesDiet,
  violatesExclusions,
} from '../ingredient-exclusions';

const product = (
  name: string,
  ingredients: string[] | null,
  allergens: string[] | null = null,
) => ({
  name,
  ingredients,
  allergens,
});

describe('violatesExclusions — concepts', () => {
  it.each([
    ['икра масаго', 'рыба'],
    ['оранжевая икра масаго', 'рыбы'],
    ['Лосось терияки', 'рыба'],
    ['копченая кета', 'рыба'],
    ['Тунец', 'рыбу'],
    ['унаги соус', 'рыба'],
    ['краб-микс соус', 'рыба'],
    ['Креветки панко', 'креветка'],
    ['Креветка в панировке', 'креветки'],
    ['рисовые шарики (том ям)', 'креветка'],
    ['Мидии', 'морепродукты'],
    ['кальмар', 'морепродуктов'],
    ['краб-микс', 'морепродукты'],
    ['икра масаго', 'икра'],
    ['Лосось', 'лосося'],
    ['Угорь', 'угря'],
  ])('%s is excluded by "%s"', (ingredient, term) => {
    expect(violatesExclusions(product('Блюдо', ['рис', ingredient]), [term])).toBe(true);
  });

  it.each(['кетчуп', 'помидор', 'микрозелень', 'курица', 'водоросли чука', 'крем чиз', 'нори'])(
    '%s is not mistaken for fish or seafood',
    (ingredient) => {
      expect(
        violatesExclusions(product('Блюдо', ['рис', ingredient]), ['рыба', 'морепродукты']),
      ).toBe(false);
    },
  );

  it('keeps fish when only shrimp is excluded', () => {
    expect(violatesExclusions(product('Ролл', ['лосось']), ['креветка'])).toBe(false);
  });

  it('looks at the product name and the allergens', () => {
    expect(violatesExclusions(product('Суши сяке', ['рис']), ['рыба'])).toBe(true);
    expect(violatesExclusions(product('Ролл', ['рис'], ['ракообразные']), ['морепродукты'])).toBe(
      true,
    );
  });

  it('rejects an unknown composition for a concept, but not for a plain term', () => {
    expect(violatesExclusions(product('Загадка', null), ['рыба'])).toBe(true);
    expect(violatesExclusions(product('Загадка', null), ['огурец'])).toBe(false);
  });

  it('matches terms outside the dictionary by substring', () => {
    expect(violatesExclusions(product('Ролл', ['Крем чиз']), ['чиз'])).toBe(true);
    expect(violatesExclusions(product('Ролл', ['Крем чиз']), ['  '])).toBe(false);
  });
});

describe('violatesExclusions — sets', () => {
  const index = buildCompositionIndex([
    product('Ролл Монако запеченный', ['лосось', 'рис']),
    product('Ролл Куритос', ['курица', 'рис']),
    product('Ролл Дон бекон', ['бекон', 'рис']),
    product('Ролл Чикен дон', ['курица', 'рис']),
  ]);

  it('finds fish inside a roll the set only names', () => {
    const set = product('Сет', ['Ролл Куритос (8 шт.)', 'ролл Монако запеченный (8 шт.)']);
    expect(violatesExclusions(set, ['рыба'], index)).toBe(true);
  });

  it('keeps a set whose rolls are all clean, whatever the spelling and condiments', () => {
    const set = product('Сет', [
      'Ролл Куритос (8 шт)',
      'Ролл Дон бекон(8 шт)',
      'ролл Чикен Дон (8 шь.)\nСоус соевый(35г) - 2шт',
      'Имбирь(30г) - 2шт',
      'Васаби-3шт.',
    ]);
    expect(violatesExclusions(set, ['рыба', 'морепродукты'], index)).toBe(false);
  });

  it('rejects a set with a roll missing from the catalogue', () => {
    const set = product('Сет', ['Ролл Куритос (8 шт)', 'Ролл Неизвестный (8 шт)']);
    expect(violatesExclusions(set, ['рыба'], index)).toBe(true);
    expect(violatesExclusions(set, ['огурец'], index)).toBe(false);
  });

  it('applies a plain term to the rolls of a set too', () => {
    const set = product('Сет', ['Ролл Дон бекон (8 шт)']);
    expect(violatesExclusions(product('x', ['рис']), ['бекон'], index)).toBe(false);
    expect(violatesExclusions(set, ['бекон'], index)).toBe(true);
  });

  it('recognises composite products', () => {
    expect(hasCompositeEntry(product('Сет', ['Ролл Куритос (8 шт)']))).toBe(true);
    expect(hasCompositeEntry(product('Ролл', ['рис', 'нори']))).toBe(false);
  });
});

describe('isRecognisedExclusion', () => {
  it('tells dictionary concepts from free text', () => {
    expect(isRecognisedExclusion('рыбу')).toBe(true);
    expect(isRecognisedExclusion('Креветки')).toBe(true);
    expect(isRecognisedExclusion('орехи')).toBe(false);
    expect(isRecognisedExclusion('')).toBe(false);
  });
});

describe('violatesExclusions — allergy', () => {
  const allergy = { allergy: true };

  it.each(['цезарь соус', 'монако соус', 'Спайси соус', 'лава соус', 'оливье соус'])(
    '%s is rejected for a fish allergy but not for a plain exclusion',
    (sauce) => {
      const roll = product('Ролл', ['курица', sauce, 'рис']);
      expect(violatesExclusions(roll, ['рыба'], undefined, allergy)).toBe(true);
      expect(violatesExclusions(roll, ['рыба'])).toBe(false);
    },
  );

  it('checks the sauces of the rolls inside a set', () => {
    const index = buildCompositionIndex([product('Ролл Куритос', ['курица', 'цезарь соус'])]);
    const set = product('Комбо', ['Ролл Куритос (8 шт)']);
    expect(violatesExclusions(set, ['креветка'], index, allergy)).toBe(true);
    expect(violatesExclusions(set, ['креветка'], index)).toBe(false);
  });

  it('keeps dishes without such sauces', () => {
    const roll = product('Мини ролл с огурцом', ['огурец', 'кунжут', 'рис', 'нори']);
    expect(violatesExclusions(roll, ['рыба', 'морепродукты'], undefined, allergy)).toBe(false);
  });
});

describe('violatesDiet', () => {
  const masago = product('Ролл Монако', ['огурец', 'икра масаго', 'рис']);
  const chicken = product('Ролл Чикен барбекю', ['курица', 'крем чиз', 'рис', 'нори']);
  const cucumber = product('Мини ролл с огурцом', ['огурец', 'кунжут', 'рис', 'нори']);
  const cheese = product('Гункан Сырный', ['крем чиз', 'рис', 'нори']);

  it.each([
    ['pregnancy', masago, true],
    ['pregnancy', product('Ролл', ['копченая кета', 'рис']), true],
    ['pregnancy', chicken, false],
    ['vegetarian', chicken, true],
    ['vegetarian', masago, true],
    ['vegetarian', cheese, false],
    ['vegetarian', cucumber, false],
    ['vegan', cheese, true],
    ['vegan', cucumber, false],
  ] as const)('%s: %o -> %s', (diet, item, expected) => {
    expect(violatesDiet(item, diet)).toBe(expected);
  });

  it('rejects an unknown composition and a set with an unsuitable roll', () => {
    expect(violatesDiet(product('Ролл', []), 'vegetarian')).toBe(true);
    const index = buildCompositionIndex([chicken]);
    const set = product('Сет', ['Ролл Чикен барбекю (8 шт)']);
    expect(violatesDiet(set, 'vegetarian', index)).toBe(true);
    expect(violatesDiet(set, 'pregnancy', index)).toBe(false);
  });
});
