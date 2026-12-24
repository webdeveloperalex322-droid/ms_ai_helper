import { describe, it, expect } from 'vitest';
import { prepareGroupLimits } from '../resources/group-limits';
import { adminRulesResource } from '../resources/admin-rules.resource';

describe('prepareGroupLimits (spec 029)', () => {
  it('turns form strings into integers', () => {
    const { payload, errors } = prepareGroupLimits({
      tone: 'x',
      min_answer_groups: '3',
      max_answer_groups: '5',
      max_cards_per_group: '6',
    });
    expect(errors).toEqual({});
    expect(payload).toEqual({
      tone: 'x',
      min_answer_groups: 3,
      max_answer_groups: 5,
      max_cards_per_group: 6,
    });
  });

  it('turns an empty field into null (default)', () => {
    const { payload, errors } = prepareGroupLimits({ max_cards_per_group: '' });
    expect(errors).toEqual({});
    expect(payload.max_cards_per_group).toBeNull();
  });

  it('refuses numbers below 1 and non-integers', () => {
    const { errors } = prepareGroupLimits({ min_answer_groups: '0', max_cards_per_group: '2.5' });
    expect(errors.min_answer_groups.message).toMatch(/целое.*1/);
    expect(errors.max_cards_per_group.message).toMatch(/целое.*1/);
  });

  it('refuses more than 20 dishes per section', () => {
    const { errors } = prepareGroupLimits({ max_cards_per_group: '21' });
    expect(errors.max_cards_per_group.message).toMatch(/20/);
  });

  it('refuses a minimum above the maximum, defaults included', () => {
    expect(
      prepareGroupLimits({ min_answer_groups: '6', max_answer_groups: '5' }).errors
        .min_answer_groups.message,
    ).toMatch(/больше максимума/);
    // Max left empty means 5.
    expect(
      prepareGroupLimits({ min_answer_groups: '6', max_answer_groups: '' }).errors
        .min_answer_groups,
    ).toBeDefined();
  });

  it('leaves the payload alone when the fields are not on the form', () => {
    expect(prepareGroupLimits({ tone: 'x' })).toEqual({ payload: { tone: 'x' }, errors: {} });
  });
});

describe('adminRulesResource', () => {
  const fakeDb = { table: (tableName: string) => ({ tableName }) };

  it('shows and edits the three limits', () => {
    const { options } = adminRulesResource(fakeDb);
    for (const column of ['min_answer_groups', 'max_answer_groups', 'max_cards_per_group']) {
      expect(options.editProperties).toContain(column);
      expect(options.showProperties).toContain(column);
      expect((options.properties as any)[column].label).toBeTruthy();
    }
  });

  it('checks limits and JSON before saving', async () => {
    class FakeValidationError extends Error {
      constructor(public propertyErrors: Record<string, { message: string }>) {
        super('invalid');
      }
    }
    const { options } = adminRulesResource(
      fakeDb,
      { jsonField: 'JsonField' },
      FakeValidationError as any,
    );
    const before = (options as any).actions.edit.before;

    const saved = await before({
      method: 'post',
      payload: {
        max_cards_per_group: '3',
        banned_phrases: '["гарантируем"]',
        'banned_phrases.0': 'гарантируем',
      },
    });
    expect(saved.payload).toEqual({ max_cards_per_group: 3, banned_phrases: '["гарантируем"]' });

    await expect(
      before({ method: 'post', payload: { max_cards_per_group: '0' } }),
    ).rejects.toBeInstanceOf(FakeValidationError);
    expect((options.properties as any).banned_phrases.components).toEqual({
      edit: 'JsonField',
      show: 'JsonField',
    });
  });
});
