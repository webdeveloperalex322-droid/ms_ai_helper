import { describe, it, expect, vi } from 'vitest';
import {
  extractExclusions,
  mentionsAllergy,
  mergeExclusions,
} from '../services/message-exclusions';
import { IntentSlotParserService } from '../services/intent-slot-parser.service';

describe('extractExclusions', () => {
  it.each<[string, string[]]>([
    ['Острый ролл без креветки', ['креветка']],
    ['Роллы без креветок', ['креветка']],
    ['Что-нибудь без рыбы и морепродуктов', ['рыба', 'морепродукты']],
    ['сет без рыбы, икры или угря до 2000', ['рыба', 'икра', 'угорь']],
    ['я не ем рыбу', ['рыба']],
    ['не люблю лосось', ['лосось']],
    ['что угодно, кроме краба', ['краб']],
    ['ролл без креветки с лососем', ['креветка']],
    ['без креветки, но с лососем', ['креветка']],
    ['мне нельзя морепродукты', ['морепродукты']],
  ])('%s', (message, expected) => {
    expect(extractExclusions(message)).toEqual(expected);
  });

  it.each(['Роллы с лососем', 'Есть ли рыба?', 'Безопасные роллы с крабом', 'Роллы без лука'])(
    'leaves "%s" to the model',
    (message) => {
      expect(extractExclusions(message)).toEqual([]);
    },
  );

  it.each<[string, string[]]>([
    ['Аллергия на морепродукты, посоветуй роллы', ['морепродукты']],
    ['У ребёнка аллергия на креветки', ['креветка']],
    ['Безопасные роллы для аллергика на рыбу', ['рыба']],
    ['у меня рыбная аллергия', ['рыба']],
    ['У меня аллергия на орехи, что заказать?', ['орехи']],
    ['аллергия на рыбу и орехи', ['рыба', 'орехи']],
    ['непереносимость молока', ['молока']],
    ['У меня аллергия, что посоветуете?', []],
    ['У меня нет аллергии, хочу лосось', []],
  ])('allergy: %s', (message, expected) => {
    expect(extractExclusions(message)).toEqual(expected);
  });
});

describe('mentionsAllergy', () => {
  it('ignores a denial', () => {
    expect(mentionsAllergy('у меня аллергия')).toBe(true);
    expect(mentionsAllergy('у меня нет аллергии')).toBe(false);
    expect(mentionsAllergy(undefined)).toBe(false);
  });
});

describe('mergeExclusions', () => {
  it('adds only what the model missed', () => {
    const slots = { excluded_ingredients: ['креветки', 'лук'] };
    expect(mergeExclusions(slots, ['креветка', 'рыба']).excluded_ingredients).toEqual([
      'креветки',
      'лук',
      'рыба',
    ]);
  });

  it('drops a preference that contradicts the exclusion', () => {
    const slots = { preferred_ingredients: ['креветка', 'сыр'] };
    expect(mergeExclusions(slots, ['креветка'])).toEqual({
      preferred_ingredients: ['сыр'],
      excluded_ingredients: ['креветка'],
    });
  });

  it('returns the slots untouched when there is nothing to add', () => {
    const slots = { category: 'rolly' };
    expect(mergeExclusions(slots, [])).toBe(slots);
  });
});

it('IntentSlotParserService recovers an exclusion the model lost', async () => {
  const service = new IntentSlotParserService(
    { parseIntent: vi.fn().mockResolvedValue({ intent: 'product_filter', slots: {} }) } as any,
    { listOptions: vi.fn().mockResolvedValue([]) } as any,
  );

  const result = await service.parse('Острый ролл без креветки', { rn: 'rn', target: 'WEB' });

  expect(result.slots.excluded_ingredients).toEqual(['креветка']);
});

it('IntentSlotParserService flags an allergy the model did not', async () => {
  const service = new IntentSlotParserService(
    { parseIntent: vi.fn().mockResolvedValue({ intent: 'product_filter', slots: {} }) } as any,
    { listOptions: vi.fn().mockResolvedValue([]) } as any,
  );

  const result = await service.parse('аллергия на рыбу', { rn: 'rn', target: 'WEB' });

  expect(result.slots).toEqual({ excluded_ingredients: ['рыба'], allergy_risk: true });
});

describe('gluten (spec 026)', () => {
  it.each<[string, string[]]>([
    ['Есть что-нибудь без глютена?', ['глютен']],
    ['Есть что-нибудь без глютена и без соевого соуса?', ['глютен', 'соевый соус']],
    ['Посоветуй безглютеновые роллы', ['глютен']],
    ['У меня целиакия, что можно заказать?', ['глютен']],
    ['непереносимость глютена, какие сеты подойдут?', ['глютен']],
    ['аллергия на глютен', ['глютен']],
    ['Хочу gluten free суши', ['глютен']],
    ['Какие блюда глютен-фри?', ['глютен']],
    ['не ем глютен', ['глютен']],
    ['без глютена и без рыбы', ['глютен', 'рыба']],
  ])('%s', (message, expected) => {
    expect(extractExclusions(message)).toEqual(expected);
  });

  it('leaves a gluten that is allowed alone', () => {
    expect(extractExclusions('глютен мне можно, хочу темпуру')).toEqual([]);
  });

  it('IntentSlotParserService treats gluten as an allergy', async () => {
    const service = new IntentSlotParserService(
      { parseIntent: vi.fn().mockResolvedValue({ intent: 'unsupported', slots: {} }) } as any,
      { listOptions: vi.fn().mockResolvedValue([]) } as any,
    );

    const result = await service.parse('У меня целиакия', { rn: 'rn', target: 'WEB' });

    expect(result.intent).toBe('product_recommendation');
    expect(result.slots).toMatchObject({ excluded_ingredients: ['глютен'], allergy_risk: true });
  });
});
