import { describe, it, expect } from 'vitest';
import { prepareJsonFields, type JsonFieldRules } from '../resources/json-fields';

const RULES: JsonFieldRules = {
  payload: { shape: 'object', nullable: false },
  allowed_br: { shape: 'array', nullable: true },
  fallback_payload: { shape: 'object', nullable: true },
};

describe('prepareJsonFields', () => {
  it('stores the edited JSON text as canonical JSON and drops the flat keys', () => {
    const { payload, errors } = prepareJsonFields(
      {
        title: 'До 1000',
        payload: '{ "intent": "product_recommendation", "slots": { "budget_max": 1000 } }',
        'payload.intent': 'product_recommendation',
        'payload.slots.budget_max': '1000',
      },
      RULES,
    );

    expect(errors).toEqual({});
    expect(payload).toEqual({
      title: 'До 1000',
      payload: '{"intent":"product_recommendation","slots":{"budget_max":1000}}',
    });
  });

  it('keeps numbers, nulls and arrays as typed in the text', () => {
    const { payload } = prepareJsonFields(
      {
        payload:
          '{"slots":{"budget_max":1000,"spicy":null,"tags":[]},"category_groups":[{"label":"роллы"}]}',
      },
      RULES,
    );
    expect(JSON.parse(payload.payload as string)).toEqual({
      slots: { budget_max: 1000, spicy: null, tags: [] },
      category_groups: [{ label: 'роллы' }],
    });
  });

  it('writes arrays as JSON text, not as a Postgres array', () => {
    const { payload } = prepareJsonFields({ allowed_br: '["tyumen", "omsk"]' }, RULES);
    expect(payload.allowed_br).toBe('["tyumen","omsk"]');
  });

  it('turns empty text of a nullable field into null', () => {
    const { payload, errors } = prepareJsonFields(
      { allowed_br: '  ', fallback_payload: '' },
      RULES,
    );
    expect(errors).toEqual({});
    expect(payload.allowed_br).toBeNull();
    expect(payload.fallback_payload).toBeNull();
  });

  it('refuses empty text of a required field', () => {
    const { errors } = prepareJsonFields({ payload: '' }, RULES);
    expect(errors.payload.message).toMatch(/обязательн/i);
  });

  it('refuses invalid JSON with the parser message', () => {
    const { errors } = prepareJsonFields({ payload: '{ "intent": ' }, RULES);
    expect(errors.payload.message).toMatch(/JSON/);
  });

  it('refuses the wrong shape', () => {
    const { errors } = prepareJsonFields({ payload: '[1, 2]', allowed_br: '{"a": 1}' }, RULES);
    expect(errors.payload.message).toMatch(/объект/);
    expect(errors.allowed_br.message).toMatch(/массив/);
  });

  it('leaves the column alone when the form sent only flat keys (no editor on the form)', () => {
    const { payload, errors } = prepareJsonFields(
      { title: 'x', 'payload.slots.budget_max': '1000' },
      RULES,
    );
    expect(errors).toEqual({});
    expect(payload).toEqual({ title: 'x' });
  });

  it('does not touch fields without a rule', () => {
    const { payload } = prepareJsonFields({ title: 'x', 'other.key': 'y' }, RULES);
    expect(payload).toEqual({ title: 'x', 'other.key': 'y' });
  });
});
