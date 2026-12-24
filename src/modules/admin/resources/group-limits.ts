/**
 * Limits of a grouped suggestion's answer in «Правила ответов» (spec 029): the form sends them as
 * strings; here they become integers or null (= default), and wrong values are refused.
 */

import type { JsonFieldErrors } from './json-fields';

const DEFAULTS = { min_answer_groups: 4, max_answer_groups: 5, max_cards_per_group: 6 } as const;
type Column = keyof typeof DEFAULTS;
const COLUMNS = Object.keys(DEFAULTS) as Column[];

/** A bigger number only makes the prompt longer. */
const MAX_CARDS_PER_GROUP = 20;

export function prepareGroupLimits(input: Record<string, unknown>): {
  payload: Record<string, unknown>;
  errors: JsonFieldErrors;
} {
  const payload: Record<string, unknown> = { ...input };
  const errors: JsonFieldErrors = {};
  const value: Partial<Record<Column, number | null>> = {};

  for (const column of COLUMNS) {
    if (!(column in input)) continue;
    const raw = input[column];
    const text = raw === null || raw === undefined ? '' : String(raw).trim();
    if (!text) {
      payload[column] = null;
      value[column] = null;
      continue;
    }
    const n = Number(text);
    if (!Number.isInteger(n) || n < 1) {
      errors[column] = { message: 'Нужно целое число от 1' };
      continue;
    }
    if (column === 'max_cards_per_group' && n > MAX_CARDS_PER_GROUP) {
      errors[column] = { message: `Не больше ${MAX_CARDS_PER_GROUP}` };
      continue;
    }
    payload[column] = n;
    value[column] = n;
  }

  if ('min_answer_groups' in value || 'max_answer_groups' in value) {
    const min = value.min_answer_groups ?? DEFAULTS.min_answer_groups;
    const max = value.max_answer_groups ?? DEFAULTS.max_answer_groups;
    if (!errors.min_answer_groups && !errors.max_answer_groups && min > max) {
      errors.min_answer_groups = { message: `Минимум разделов больше максимума (${max})` };
    }
  }

  return { payload, errors };
}
