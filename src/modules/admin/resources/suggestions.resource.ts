interface ToggleRequest {
  method?: string;
  payload?: Record<string, unknown> | null;
}

interface ToggleContext {
  resource: {
    update: (id: string, params: Record<string, unknown>) => Promise<unknown>;
    findOne: (id: string) => Promise<{ toJSON: (admin?: unknown) => any } | null>;
  };
  record?: { id: () => string; params: Record<string, unknown> };
  currentAdmin?: unknown;
}

const isTrue = (v: unknown) => v === true || v === 'true';

/**
 * Handler of the hidden `toggleEnabled` record action: the list switch posts
 * the wanted state (`enabled: 'true' | 'false'`), so two open tabs cannot undo
 * each other by flipping; without a value it flips the current one. POST only.
 * Runtime already honours `enabled` (SuggestionService list, suggestion_id check).
 */
export async function toggleSuggestionEnabled(
  request: ToggleRequest,
  _response: unknown,
  context: ToggleContext,
) {
  const record = context.record;
  if (!record) throw new Error('toggleEnabled needs a record');
  if (request.method?.toLowerCase() !== 'post') {
    // A plain link must not change data: answer with the record as it is.
    return {
      record: { id: record.id(), params: record.params },
      notice: { message: 'Переключение только кнопкой в списке', type: 'error' as const },
    };
  }

  const wanted = request.payload?.enabled;
  const enabled = wanted === undefined ? !isTrue(record.params.enabled) : isTrue(wanted);

  await context.resource.update(record.id(), { enabled, updated_at: new Date() });
  const fresh = await context.resource.findOne(record.id());

  return {
    record: fresh?.toJSON(context.currentAdmin) ?? {
      id: record.id(),
      params: { ...record.params, enabled },
    },
    notice: {
      message: enabled ? 'Подсказка включена' : 'Подсказка выключена',
      type: 'success' as const,
    },
  };
}

export function suggestionsResource(db: any, components: { enabledToggle?: string } = {}) {
  return {
    resource: db.table('assistant_suggestions'),
    options: {
      navigation: { name: 'Подсказки', icon: 'Chat' },
      actions: {
        toggleEnabled: {
          actionType: 'record',
          label: 'Включить / выключить',
          icon: 'Power',
          component: false,
          // Driven by the switch in the list, not by a menu button.
          isVisible: false,
          isAccessible: true,
          handler: toggleSuggestionEnabled,
        },
      },
      listProperties: ['code', 'title', 'enabled', 'sort_order', 'target', 'updated_at'],
      filterProperties: ['rn', 'enabled', 'target', 'code'],
      showProperties: [
        'id',
        'rn',
        'code',
        'title',
        'emoji',
        'enabled',
        'sort_order',
        'screen_context',
        'target',
        'active_from',
        'active_to',
        'allowed_br',
        'payload',
        'availability_rules',
        'fallback_payload',
        'created_at',
        'updated_at',
      ],
      editProperties: [
        'rn',
        'code',
        'title',
        'emoji',
        'enabled',
        'sort_order',
        'screen_context',
        'target',
        'active_from',
        'active_to',
        'allowed_br',
        'payload',
        'availability_rules',
        'fallback_payload',
      ],
      properties: {
        id: { label: 'ID' },
        rn: { label: 'Торговая сеть (rn)' },
        code: { label: 'Код подсказки' },
        title: { label: 'Заголовок' },
        emoji: { label: 'Эмодзи' },
        enabled: {
          label: 'Активна',
          ...(components.enabledToggle ? { components: { list: components.enabledToggle } } : {}),
        },
        sort_order: { label: 'Порядок сортировки' },
        screen_context: { label: 'Контекст экрана' },
        screen_contexts: { label: 'Контексты экрана (JSON)', type: 'textarea' },
        target: { label: 'Платформа' },
        active_from: { label: 'Активна с' },
        active_to: { label: 'Активна по' },
        allowed_br: { label: 'Разрешённые города (JSON)', type: 'textarea' },
        payload: { label: 'Payload (JSON)', type: 'textarea' },
        availability_rules: { label: 'Правила видимости (JSON)', type: 'textarea' },
        fallback_payload: { label: 'Fallback payload (JSON)', type: 'textarea' },
        created_at: { label: 'Создана' },
        updated_at: { label: 'Обновлена' },
      },
    },
  };
}
