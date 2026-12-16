import { describe, it, expect } from 'vitest';
import { normalizeMessage } from '../services/normalize-message';

describe('normalizeMessage', () => {
  it.each([
    ['  Что с   лососем?! ', 'что с лососем'],
    ['что с лососем', 'что с лососем'],
    ['Запечённый ролл', 'запеченный ролл'],
    ['Сет до 1500 ₽, на двоих', 'сет до 1500 на двоих'],
    ['скидка 1,5 %', 'скидка 1.5'],
    ['???', ''],
  ])('%s', (message, expected) => {
    expect(normalizeMessage(message)).toBe(expected);
  });

  it('keeps different numbers apart', () => {
    expect(normalizeMessage('сет до 1500')).not.toBe(normalizeMessage('сет до 2500'));
  });
});
