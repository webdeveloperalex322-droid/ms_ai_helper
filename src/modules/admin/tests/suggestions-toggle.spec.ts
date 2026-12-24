import { describe, it, expect, vi } from 'vitest';
import { suggestionsResource, toggleSuggestionEnabled } from '../resources/suggestions.resource';

const fakeDb = { table: (tableName: string) => ({ tableName }) };

function makeContext(params: Record<string, unknown>) {
  const stored = { ...params };
  const resource = {
    update: vi.fn(async (_id: string, patch: Record<string, unknown>) => {
      Object.assign(stored, patch);
      return stored;
    }),
    findOne: vi.fn(async () => ({ toJSON: () => ({ id: 's1', params: { ...stored } }) })),
  };
  const record = { id: () => 's1', params: stored };
  return { resource, record, currentAdmin: { email: 'a' }, stored };
}

describe('toggleSuggestionEnabled', () => {
  it('sets enabled to the requested value and bumps updated_at', async () => {
    const ctx = makeContext({ enabled: true });
    const res = await toggleSuggestionEnabled(
      { method: 'post', payload: { enabled: 'false' } },
      {},
      ctx as any,
    );

    expect(ctx.resource.update).toHaveBeenCalledWith(
      's1',
      expect.objectContaining({ enabled: false, updated_at: expect.any(Date) }),
    );
    expect(res.record.params.enabled).toBe(false);
    expect(res.notice.type).toBe('success');
  });

  it('flips the current value when no value is given', async () => {
    const ctx = makeContext({ enabled: false });
    await toggleSuggestionEnabled({ method: 'post', payload: {} }, {}, ctx as any);
    expect(ctx.resource.update).toHaveBeenCalledWith(
      's1',
      expect.objectContaining({ enabled: true }),
    );
  });

  it('refuses GET: a link must not change data', async () => {
    const ctx = makeContext({ enabled: true });
    const res = await toggleSuggestionEnabled(
      { method: 'get', payload: { enabled: 'false' } },
      {},
      ctx as any,
    );
    expect(ctx.resource.update).not.toHaveBeenCalled();
    expect(res.record.params.enabled).toBe(true);
    expect(res.notice.type).toBe('error');
  });
});

describe('suggestionsResource', () => {
  it('registers the hidden toggle action and the list switch', () => {
    const config = suggestionsResource(fakeDb, { enabledToggle: 'EnabledToggle' });
    const action = (config.options as any).actions.toggleEnabled;
    expect(action.actionType).toBe('record');
    expect(action.isVisible).toBe(false);
    expect(action.component).toBe(false);
    expect((config.options.properties as any).enabled.components.list).toBe('EnabledToggle');
  });

  it('works without components (tests, scripts)', () => {
    const config = suggestionsResource(fakeDb);
    expect((config.options.properties as any).enabled.components).toBeUndefined();
    expect((config.options.properties as any).payload.components).toBeUndefined();
  });

  it('edits the jsonb columns with the JSON editor', () => {
    const config = suggestionsResource(fakeDb, { jsonField: 'JsonField' });
    const props = config.options.properties as any;
    for (const column of ['payload', 'availability_rules', 'fallback_payload', 'allowed_br']) {
      expect(props[column].components).toEqual({ edit: 'JsonField', show: 'JsonField' });
    }
  });

  it('parses the JSON text before saving and refuses broken JSON', async () => {
    class FakeValidationError extends Error {
      constructor(public propertyErrors: Record<string, { message: string }>) {
        super('invalid');
      }
    }
    const config = suggestionsResource(fakeDb, {}, FakeValidationError as any);
    const before = (config.options as any).actions.edit.before;

    const saved = await before({
      method: 'post',
      payload: {
        title: 'До 1000',
        payload: '{"intent":"product_recommendation","retrieval_query":"недорого"}',
        'payload.intent': 'product_recommendation',
      },
    });
    expect(saved.payload).toEqual({
      title: 'До 1000',
      payload: '{"intent":"product_recommendation","retrieval_query":"недорого"}',
    });

    await expect(
      before({ method: 'post', payload: { payload: '{ broken' } }),
    ).rejects.toBeInstanceOf(FakeValidationError);
    // Opening the form (GET) passes through.
    const get = { method: 'get', payload: null };
    expect(await before(get)).toBe(get);
  });
});
