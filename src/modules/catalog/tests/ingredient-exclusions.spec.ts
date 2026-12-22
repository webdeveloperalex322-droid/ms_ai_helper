import { describe, it, expect } from 'vitest';
import {
  buildCompositionIndex,
  hasCompositeEntry,
  hasSoyPacket,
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

describe('violatesExclusions — gluten (spec 026)', () => {
  const withReference = (
    name: string,
    ingredients: string[] | null,
    text: string,
    complete = true,
  ) => ({ ...product(name, ingredients), reference: { text, complete } });

  const PHILADELPHIA =
    'Рис заправл.(рис, сушиза (уксус Мицукан, сахар, соль)), лосось, сыр сливочный (творог, ' +
    'загуститель (Е1422), стабилизаторы камедь рожкового дерева и гуаровая камедь), водоросли нори';

  it.each(['без глютена', 'глютен', 'безглютеновое', 'целиакия', 'пшеницы'])(
    '"%s" is a dictionary concept',
    (term) => expect(isRecognisedExclusion(term)).toBe(true),
  );

  it('finds wheat starch hidden in the surimi of the reference', () => {
    const roll = withReference(
      'Ролл Калифорния в кунжуте',
      ['краб-микс', 'огурец', 'рис', 'нори'],
      'Рис, крабовые палочки (сурими (фарш рыбный; вода; крахмал пшеничный; сахар)), огурцы',
    );
    expect(violatesExclusions(roll, ['глютен'])).toBe(true);
  });

  it('keeps a dish whose reference has "камедь рожкового дерева" and no gluten', () => {
    const roll = withReference(
      'Ролл Филадельфия классика',
      ['лосось', 'крем чиз', 'рис', 'нори'],
      PHILADELPHIA,
    );
    expect(violatesExclusions(roll, ['глютен'])).toBe(false);
  });

  it.each([
    'Рис, курица (пш.мука, соль), огурец',
    'Соус унаги (вода, сахар, соус соевый (вода, соя, пшеница, соль))',
    'Майонез, соевый соус, имбирь',
    'Сухари панировочные, креветка',
    'Белок пшеничный (глютен), рис',
  ])('a reference marker excludes the dish: %s', (text) => {
    expect(violatesExclusions(withReference('Ролл', ['рис'], text), ['глютен'])).toBe(true);
  });

  it('does not take "манго" for "манка" or "пшено" in words that only resemble markers', () => {
    expect(violatesExclusions(product('Ролл', ['манго', 'рис', 'нори']), ['глютен'])).toBe(false);
  });

  it.each([
    'темпурный кляр',
    'панировочные сухари',
    'Креветки панко',
    'тесто.',
    'лапша рамен',
    'тортилья',
    'унаги соус',
    'яки соус',
    'соус вок',
    'барбекю соус',
    'водоросли чука',
    'краб-микс',
    'наггетсы куриные 100 гр',
    'бульон мисо.',
    'Шаурма-боул.',
  ])('a catalogue carrier excludes the dish: %s', (ingredient) => {
    expect(violatesExclusions(product('Блюдо', ['рис', ingredient]), ['глютен'])).toBe(true);
  });

  it('the catalogue still wins over a clean reference', () => {
    const roll = withReference(
      'Ролл Филадельфия темпура',
      ['лосось', 'темпурный кляр'],
      PHILADELPHIA,
    );
    expect(violatesExclusions(roll, ['глютен'])).toBe(true);
  });

  it.each(['спайси соус', 'монако соус', 'японский соус', 'соус гамадари', 'соус неаполитанский'])(
    '%s excludes the dish without a complete reference only',
    (sauce) => {
      const ingredients = ['курица', sauce, 'рис'];
      expect(violatesExclusions(product('Ролл', ingredients), ['глютен'])).toBe(true);
      expect(violatesExclusions(withReference('Ролл', ingredients, PHILADELPHIA), ['глютен'])).toBe(
        false,
      );
      expect(
        violatesExclusions(withReference('Ролл', ingredients, PHILADELPHIA, false), ['глютен']),
      ).toBe(true);
    },
  );

  it('without a reference, any sauce and a "Фирменный десерт" count as undisclosed', () => {
    expect(violatesExclusions(product('Чизкейк ваниль', ['Фирменный десерт']), ['глютен'])).toBe(
      true,
    );
    expect(
      violatesExclusions(
        product('Соус Сладкий чили', ['Соус Тайский Сладкий чили - прозрачный соус']),
        ['глютен'],
      ),
    ).toBe(true);
    expect(
      violatesExclusions(product('Ролл', ['курица', 'укропный соус', 'рис']), ['глютен']),
    ).toBe(true);
  });

  it('rejects an unknown composition, and a cut reference proves nothing', () => {
    expect(violatesExclusions(product('Ролл', null), ['глютен'])).toBe(true);
    expect(violatesExclusions(withReference('Ролл', null, 'рис, лосось', false), ['глютен'])).toBe(
      true,
    );
    expect(violatesExclusions(withReference('Ролл', null, 'рис, лосось'), ['глютен'])).toBe(false);
  });

  it('judges a set by its rolls, with their reference compositions', () => {
    const index = buildCompositionIndex([
      withReference('Ролл Филадельфия классика', ['лосось', 'рис'], PHILADELPHIA),
      withReference('Ролл Калифорния', ['огурец', 'рис'], 'сурими (крахмал пшеничный), огурец'),
    ]);
    const clean = product('Сет', ['Ролл Филадельфия классика (8 шт.)']);
    const mixed = product('Сет', ['Ролл Филадельфия классика (8 шт.)', 'Ролл Калифорния (8 шт.)']);
    expect(violatesExclusions(clean, ['глютен'], index)).toBe(false);
    expect(violatesExclusions(mixed, ['глютен'], index)).toBe(true);
  });

  it('works together with other exclusions', () => {
    const roll = withReference('Ролл Филадельфия классика', ['лосось', 'рис'], PHILADELPHIA);
    const veggie = withReference(
      'Мини ролл с огурцом',
      ['огурец', 'рис', 'нори'],
      'рис, огурцы, нори',
    );
    expect(violatesExclusions(roll, ['глютен', 'рыба'])).toBe(true);
    expect(violatesExclusions(veggie, ['глютен', 'рыба'])).toBe(false);
  });
});

describe('violatesExclusions — soy sauce (spec 026)', () => {
  const index = buildCompositionIndex([
    product('Ролл Филадельфия классика', ['лосось', 'крем чиз', 'рис', 'нори']),
  ]);

  it('packed soy sauce does not exclude a set, soy sauce in the recipe does', () => {
    const set = product('Сет', ['Ролл Филадельфия классика (8 шт.).\nСоус соевый(35г) - 2шт']);
    expect(violatesExclusions(set, ['глютен'], index)).toBe(false);
    expect(violatesExclusions(set, ['соевого соуса'], index)).toBe(false);
    expect(hasSoyPacket(set.ingredients)).toBe(true);

    const unagi = product('Ролл', ['угорь', 'унаги соус', 'рис']);
    expect(violatesExclusions(unagi, ['соевого соуса'])).toBe(true);
    expect(hasSoyPacket(unagi.ingredients)).toBe(false);
  });

  it('the soy sauce product itself is excluded', () => {
    expect(violatesExclusions(product('Соус соевый', ['соус соевый']), ['глютен'])).toBe(true);
    expect(violatesExclusions(product('Соус соевый', ['соус соевый']), ['сои'])).toBe(true);
  });
});
