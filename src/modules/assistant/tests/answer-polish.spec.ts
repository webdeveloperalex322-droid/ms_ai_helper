import { describe, expect, it } from 'vitest';
import {
  polishQuickReplies,
  polishReasons,
  polishText,
  rublesSign,
  shortComposition,
} from '../services/answer-polish';

describe('shortComposition', () => {
  it('keeps three telling ingredients and drops rice, nori and cooking notes', () => {
    expect(
      shortComposition([
        'Крем чиз',
        'курица',
        'лук фри',
        'цезарь соус',
        'рис',
        'нори *Мы обжариваем ролл в панировке',
      ]),
    ).toBe('крем чиз, курица, лук фри');
    expect(shortComposition(['Лосось', 'рис.'])).toBe('лосось');
    expect(shortComposition(['Наггетсы 6шт'])).toBe('наггетсы');
  });

  it('strips piece counts and the sauces after the rolls of a set', () => {
    expect(
      shortComposition([
        'Ролл Филадельфия лайт сяке (8 шт.)',
        'ролл Калифорния классика (4 шт.)',
        'ролл Чикен темпура (4 шт.).\nСоус соевый(35г) - 1шт',
      ]),
    ).toBe('ролл филадельфия лайт сяке, ролл калифорния классика');
  });

  it('returns null without usable ingredients', () => {
    expect(shortComposition(null)).toBeNull();
    expect(shortComposition(['рис', 'нори'])).toBeNull();
  });
});

describe('polishReasons', () => {
  const card = (name: string, reason: string, composition: string | null = 'лосось, крем чиз') => ({
    name,
    reason,
    composition,
  });

  it('keeps a reason that tells the dish apart', () => {
    expect(polishReasons([card('Ролл Лава с лососем', 'под соусом лава')])[0].reason).toBe(
      'под соусом лава',
    );
  });

  it('replaces a reason that repeats the name', () => {
    const [pizza, roll] = polishReasons([
      card('Суши-пицца с лососем', 'суши-пицца с лососем'),
      card('Ролл Острый с курицей', 'острый с курицей'),
    ]);
    expect(pizza.reason).toBe('в составе: лосось, крем чиз');
    expect(roll.reason).toBe('в составе: лосось, крем чиз');
  });

  it('replaces a reason shared by three cards and a generic one', () => {
    const cards = polishReasons([
      card('A', 'подходит по указанному составу', 'лосось'),
      card('B', 'подходит по указанному составу', 'курица'),
      card('C', 'подходит по указанному составу', 'угорь'),
      card('D', 'подходит под запрос', 'огурец'),
    ]);
    expect(cards.map((c) => c.reason)).toEqual([
      'в составе: лосось',
      'в составе: курица',
      'в составе: угорь',
      'в составе: огурец',
    ]);
  });

  it('leaves a useless reason when there is no composition to show', () => {
    expect(polishReasons([card('Суп', 'суп', null)])[0].reason).toBe('суп');
  });
});

describe('polishText', () => {
  it.each([
    [
      'Привет! С первого заказа начисляется 150 баллов.',
      'С первого заказа начисляется 150 баллов.',
    ],
    ['Здравствуйте, доставка занимает 90–120 минут.', 'Доставка занимает 90–120 минут.'],
    ['Самое дешёвое — «Гункан Сырный» за 89 RUB.', 'Самое дешёвое — «Гункан Сырный» за 89 ₽.'],
    ['Приветственные баллы — 150.', 'Приветственные баллы — 150.'],
    ['В Супе Том Ям (n=6) кинзы нет.', 'В Супе Том Ям кинзы нет.'],
  ])('%s', (input, expected) => {
    expect(polishText(input)).toBe(expected);
  });
});

describe('rublesSign', () => {
  it('does not touch words that only start with RUB', () => {
    expect(rublesSign('Что-нибудь на 200 RUB')).toBe('Что-нибудь на 200 ₽');
    expect(rublesSign('RUBY 5')).toBe('RUBY 5');
  });
});

describe('polishQuickReplies', () => {
  it('drops "more", repeats of the question and duplicates, keeps three', () => {
    expect(
      polishQuickReplies(
        [
          'Показать ещё неострые',
          'супы',
          'Только мисо',
          'только мисо',
          'Том ям',
          'С курицей',
          'Сеты',
        ],
        { userMessage: 'Супы' },
      ),
    ).toEqual(['Только мисо', 'Том ям', 'С курицей']);
  });

  it('drops "cheaper" when dishes are already sorted by price', () => {
    expect(
      polishQuickReplies(['Показать дешевле', 'Что-нибудь на 200 RUB'], { sortedByPrice: true }),
    ).toEqual(['Что-нибудь на 200 ₽']);
    expect(polishQuickReplies(['Показать дешевле'])).toEqual(['Показать дешевле']);
  });

  it('capitalizes and ignores non-strings', () => {
    expect(polishQuickReplies(['острый с лососем', 42, ''])).toEqual(['Острый с лососем']);
  });
});
