import { prepareJsonFields, type HookRequest, type JsonFieldRules } from './json-fields';
import { prepareGroupLimits } from './group-limits';

/** jsonb columns of `admin_rules`, edited as JSON text (ADR-044). */
const RULES_JSON_FIELDS: JsonFieldRules = {
  banned_phrases: { shape: 'array', nullable: true },
  fallback_templates: { shape: 'object', nullable: true },
};

type ValidationErrorClass = new (
  propertyErrors: Record<string, { message: string }>,
  baseError?: { message: string },
) => Error;

/** JSON fields and the limits of a grouped suggestion's answer, checked before saving (spec 029). */
function rulesBeforeHook(ValidationError?: ValidationErrorClass) {
  return async <T extends HookRequest>(request: T): Promise<T> => {
    if (request.method?.toLowerCase() !== 'post' || !request.payload) return request;

    const json = prepareJsonFields(request.payload, RULES_JSON_FIELDS);
    const limits = prepareGroupLimits(json.payload);
    const errors = { ...json.errors, ...limits.errors };
    if (Object.keys(errors).length) {
      if (ValidationError) {
        throw new ValidationError(errors, { message: 'Исправьте отмеченные поля' });
      }
      throw new Error(
        Object.entries(errors)
          .map(([k, e]) => `${k}: ${e.message}`)
          .join('; '),
      );
    }
    return { ...request, payload: limits.payload };
  };
}

export function adminRulesResource(
  db: any,
  components: { jsonField?: string } = {},
  ValidationError?: ValidationErrorClass,
) {
  const before = rulesBeforeHook(ValidationError);
  const json = (label: string) => ({
    label,
    type: 'textarea' as const,
    ...(components.jsonField
      ? { components: { edit: components.jsonField, show: components.jsonField } }
      : {}),
  });

  return {
    resource: db.table('admin_rules'),
    options: {
      navigation: { name: 'Настройки', icon: 'Settings' },
      actions: {
        new: { before },
        edit: { before },
      },
      listProperties: ['rn', 'br', 'target', 'max_cards_in_response', 'updated_at'],
      filterProperties: ['rn', 'br', 'target'],
      showProperties: [
        'id',
        'rn',
        'br',
        'target',
        'tone',
        'max_cards_in_response',
        'max_suggestions_on_screen',
        'min_answer_groups',
        'max_answer_groups',
        'max_cards_per_group',
        'banned_phrases',
        'fallback_templates',
        'updated_at',
      ],
      editProperties: [
        'rn',
        'br',
        'target',
        'tone',
        'max_cards_in_response',
        'max_suggestions_on_screen',
        'min_answer_groups',
        'max_answer_groups',
        'max_cards_per_group',
        'banned_phrases',
        'fallback_templates',
      ],
      properties: {
        id: { label: 'ID' },
        rn: { label: 'Торговая сеть (rn)' },
        br: { label: 'Город (br)', description: 'Пусто = глобальное правило' },
        target: { label: 'Платформа' },
        tone: { label: 'Тональность', type: 'textarea' },
        max_cards_in_response: { label: 'Макс. карточек в ответе' },
        max_suggestions_on_screen: { label: 'Макс. подсказок на экране' },
        min_answer_groups: {
          label: 'Мин. разделов в подсказке с группами',
          description: 'Пусто = 4. Если в меню города разделов меньше, покажутся все.',
        },
        max_answer_groups: {
          label: 'Макс. разделов в подсказке с группами',
          description: 'Пусто = 5',
        },
        max_cards_per_group: {
          label: 'Макс. блюд в разделе',
          description: 'Пусто = 6, не больше 20',
        },
        banned_phrases: json('Запрещённые фразы (JSON массив)'),
        fallback_templates: json('Шаблоны fallback (JSON)'),
        updated_at: { label: 'Обновлено' },
      },
    },
  };
}
