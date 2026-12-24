/**
 * jsonb columns in AdminJS forms.
 *
 * AdminJS flattens a jsonb value into `payload.intent`, `payload.slots.budget_max`, ... and a
 * plain textarea reads `params.payload`, which no longer exists: the field showed empty and
 * `retrieval_query` could not be seen or edited. The `JsonField` component (components/json-field)
 * sends the whole value as JSON text under the column name instead; this module turns that text
 * back into what is written to the column.
 */

export interface JsonFieldRule {
  shape: 'object' | 'array';
  nullable: boolean;
}

export type JsonFieldRules = Record<string, JsonFieldRule>;

export type JsonFieldErrors = Record<string, { message: string }>;

type Params = Record<string, unknown>;

/**
 * For every column with a rule: drops the flat `column.*` keys, parses the JSON text and checks
 * its shape. The value is written as JSON text: given a JS array, pg would send a Postgres array
 * literal, which a jsonb column refuses.
 *
 * A column that came only as flat keys (no editor on the form) is left out of the update: those
 * values are strings ("1000"), and writing them back would change the types.
 */
export function prepareJsonFields(
  input: Params,
  rules: JsonFieldRules,
): { payload: Params; errors: JsonFieldErrors } {
  const payload: Params = {};
  const errors: JsonFieldErrors = {};

  const ruleFor = (key: string) =>
    Object.keys(rules).find((column) => key === column || key.startsWith(`${column}.`));

  for (const [key, value] of Object.entries(input)) {
    if (!ruleFor(key)) payload[key] = value;
  }

  for (const [column, rule] of Object.entries(rules)) {
    const raw = input[column];
    if (typeof raw !== 'string') continue;

    const text = raw.trim();
    if (!text) {
      if (rule.nullable) payload[column] = null;
      else errors[column] = { message: 'Поле обязательно: нужен JSON' };
      continue;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      errors[column] = { message: `Неверный JSON: ${(error as Error).message}` };
      continue;
    }

    if (parsed === null) {
      if (rule.nullable) payload[column] = null;
      else errors[column] = { message: 'Поле обязательно: нужен JSON' };
      continue;
    }

    const isArray = Array.isArray(parsed);
    const fits = rule.shape === 'array' ? isArray : typeof parsed === 'object' && !isArray;
    if (!fits) {
      errors[column] = {
        message: rule.shape === 'array' ? 'Нужен JSON-массив […]' : 'Нужен JSON-объект {…}',
      };
      continue;
    }

    payload[column] = JSON.stringify(parsed);
  }

  return { payload, errors };
}

export interface HookRequest {
  method?: string;
  payload?: Params | null;
}

/**
 * `before` hook for the new / edit actions. `ValidationError` comes from adminjs (ESM, loaded at
 * runtime): the error handler checks `instanceof`, so it has to be that very class.
 */
export function jsonFieldsBeforeHook(
  rules: JsonFieldRules,
  ValidationError?: new (propertyErrors: JsonFieldErrors, baseError?: { message: string }) => Error,
) {
  return async <T extends HookRequest>(request: T): Promise<T> => {
    if (request.method?.toLowerCase() !== 'post' || !request.payload) return request;

    const { payload, errors } = prepareJsonFields(request.payload, rules);
    if (Object.keys(errors).length) {
      if (ValidationError) {
        throw new ValidationError(errors, { message: 'Исправьте JSON в отмеченных полях' });
      }
      throw new Error(
        Object.entries(errors)
          .map(([k, e]) => `${k}: ${e.message}`)
          .join('; '),
      );
    }
    return { ...request, payload };
  };
}
