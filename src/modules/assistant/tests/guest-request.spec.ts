import { describe, it, expect, vi } from 'vitest';
import {
  applyGuestRequest,
  asksAboutRestaurants,
  complaintReply,
  isComplaint,
} from '../services/guest-request';
import { withDietNotice } from '../services/diet-policy';
import { IntentSlotParserService } from '../services/intent-slot-parser.service';

describe('isComplaint', () => {
  it.each([
    'Где мой заказ? Жду уже два часа',
    'где курьер',
    'Мне привезли холодные роллы, верните деньги',
    'привезли не то',
    'заказ до сих пор не приехал',
    'хочу пожаловаться на курьера',
    'Я отравился вашими роллами',
  ])('%s', (message) => expect(isComplaint(message)).toBe(true));

  it.each([
    'Где заказать роллы?',
    'где заказ забрать',
    'Хочу холодные роллы',
    'Сколько стоит доставка?',
    'Как быстро привезёте заказ?',
    'сет на троих',
  ])('not a complaint: %s', (message) => expect(isComplaint(message)).toBe(false));

  it('gives the support phone and sends an ill guest to a doctor', () => {
    expect(complaintReply('где мой заказ', '8 800').reply_text).toContain('8 800');
    expect(complaintReply('где мой заказ', '8 800').reply_text).not.toContain('врач');
    expect(complaintReply('я отравился', '8 800').reply_text).toContain('врач');
  });
});

describe('asksAboutRestaurants', () => {
  it.each(['Где находятся ваши рестораны?', 'До скольки вы работаете?', 'адреса самовывоза'])(
    '%s',
    (message) => expect(asksAboutRestaurants(message)).toBe(true),
  );
  it('ignores other service questions', () => {
    expect(asksAboutRestaurants('Как потратить бонусы?')).toBe(false);
  });
});

describe('applyGuestRequest', () => {
  it.each([
    ['Я беременна, что мне можно?', { diet: 'pregnancy' }],
    ['Я вегетарианец', { diet: 'vegetarian' }],
    ['не ем мясо и рыбу', { diet: 'vegetarian' }],
    ['есть веганские роллы?', { diet: 'vegan' }],
    ['Что самое дешёвое в меню?', { sort: 'price' }],
    ['Что-нибудь низкокалорийное', { sort: 'calories' }],
    ['Что взять ребёнку 5 лет?', { category: 'kids' }],
    ['не ем мясо', {}],
    ['роллы недорого', {}],
  ])('%s', (message, expected) => expect(applyGuestRequest({}, message)).toEqual(expected));

  it('does not replace what the guest named with the children menu', () => {
    expect(applyGuestRequest({ category: 'rolly' }, 'роллы ребёнку').category).toBe('rolly');
    const allergy = { allergy_risk: true, excluded_ingredients: ['креветка'] };
    expect(applyGuestRequest(allergy, 'У ребёнка аллергия на креветки')).toEqual(allergy);
  });
});

describe('IntentSlotParserService', () => {
  const build = (intent: string) => {
    const parseIntent = vi.fn().mockResolvedValue({ intent, slots: {} });
    const resolver = { listOptions: vi.fn().mockResolvedValue([]) };
    return {
      parseIntent,
      parser: new IntentSlotParserService({ parseIntent } as any, resolver as any),
    };
  };
  const context = { rn: 'rn', target: 'WEB' };

  it('recognises a complaint without the model', async () => {
    const { parser, parseIntent } = build('unsupported');
    expect((await parser.parse('где мой заказ', context)).intent).toBe('complaint');
    expect(parseIntent).not.toHaveBeenCalled();
  });

  it('keeps a diet request in the menu even if the model rejected it', async () => {
    const { parser } = build('unsupported');
    const result = await parser.parse('Я беременна, что мне можно?', context);
    expect(result).toMatchObject({
      intent: 'product_recommendation',
      slots: { diet: 'pregnancy' },
    });
  });

  it('does not turn a service question into a menu one', async () => {
    const { parser } = build('info_question');
    expect((await parser.parse('скидки беременным?', context)).intent).toBe('info_question');
  });
});

describe('withDietNotice', () => {
  const answer: any = {
    reply_text: 'Точно можно!',
    cards: [{ product_id: 'p', reason: 'полезно для малыша' }],
    quick_replies: ['x'],
  };
  const plain = { isAllergy: false };

  it('replaces the wording of the model for a pregnancy', () => {
    const result = withDietNotice(answer, { diet: 'pregnancy' }, plain);
    expect(result.reply_text).toContain('врачом');
    expect(result.reply_text).not.toContain('Точно можно');
    expect(result.cards[0].reason).not.toContain('малыша');
  });

  it('never advises a pregnant guest to lift the restrictions', () => {
    const empty = { ...answer, reply_text: 'Попробуйте снять ограничения', cards: [] };
    const result = withDietNotice(empty, { diet: 'pregnancy' }, plain);
    expect(result.reply_text).toContain('врачом');
    expect(result.reply_text).not.toContain('снять');
  });

  it('keeps the allergy text and adds the doctor', () => {
    const result = withDietNotice(answer, { diet: 'pregnancy' }, { isAllergy: true });
    expect(result.reply_text).toMatch(/^Точно можно! .*врачом/);
  });

  it('leaves ordinary answers alone', () => {
    expect(withDietNotice(answer, {}, plain)).toBe(answer);
  });
});

describe('a request without heat', () => {
  it.each(['Роллы без острого', 'что-нибудь не острое', 'неострый ролл', 'я не ем острое'])(
    '%s turns the spicy filter off',
    (message) => {
      const slots = applyGuestRequest({ excluded_ingredients: ['острое', 'лук'] }, message);
      expect(slots.spicy).toBe(false);
      expect(slots.excluded_ingredients).toEqual(['лук']);
    },
  );

  it.each(['Острый ролл без креветки', 'самое острое'])('%s does not', (message) => {
    expect(applyGuestRequest({}, message).spicy).toBeUndefined();
  });
});
