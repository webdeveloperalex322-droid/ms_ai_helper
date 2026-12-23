/**
 * AdminJS ignores a `label` set on a property or an action: the interface
 * text comes only from translations (`resources.<id>.properties.<name>`,
 * `resources.<id>.actions.<name>`, `resources.<id>.labels.<id>`). Resource files
 * keep their Russian `label`s next to each field; this helper turns them into
 * `options.translations.ru`, so a label is written once.
 */

const BOOLEAN_LABELS = { true: 'Да', false: 'Нет' };

interface ResourceConfig {
  // @adminjs/sql's db.table() gives ResourceMetadata ({ tableName }); the
  // decorated Resource built from it reports the same name through id().
  resource: { id?: () => string; tableName?: string };
  options: {
    properties?: Record<
      string,
      {
        label?: string;
        availableValues?: Array<{ value: string; label?: string }>;
      } & Record<string, unknown>
    >;
    actions?: Record<string, ({ label?: string } & Record<string, unknown>) | undefined>;
    translations?: Record<string, unknown>;
    [key: string]: unknown;
  };
}

export interface RuResourceTranslation {
  labels: Record<string, unknown>;
  properties: Record<string, string>;
  actions: Record<string, string>;
}

/** The resource id AdminJS uses: the table name for @adminjs/sql. */
function resourceId(config: ResourceConfig): string {
  const id = config.resource.tableName ?? config.resource.id?.();
  if (!id) throw new Error('localizeResource: resource has no id()');
  return id;
}

export function buildRuResourceTranslation(
  config: ResourceConfig,
  title: string,
): RuResourceTranslation {
  const id = resourceId(config);
  const properties: Record<string, string> = {};
  // Boolean badges and filters read `labels.<property>.true|false`; defining
  // it for every property is harmless for the non-boolean ones.
  const labels: Record<string, unknown> = { [id]: title };
  for (const [name, options] of Object.entries(config.options.properties ?? {})) {
    if (options?.label) properties[name] = options.label;
    // Enum badges read `labels.<property>.<option label>` and otherwise fall
    // back to lodash startCase, which would capitalise every Russian word.
    const valueLabels: Record<string, string> = {};
    for (const option of options?.availableValues ?? []) {
      const text = option.label ?? option.value;
      valueLabels[text] = text;
    }
    labels[name] = { ...BOOLEAN_LABELS, ...valueLabels };
  }
  const actions: Record<string, string> = {};
  for (const [name, options] of Object.entries(config.options.actions ?? {})) {
    if (options?.label) actions[name] = options.label;
  }
  return { labels, properties, actions };
}

/** Returns the resource config with Russian translations attached. */
export function localizeResource<T extends ResourceConfig>(
  config: T,
  title: string,
): T & { options: T['options'] & { translations: { ru: RuResourceTranslation } } } {
  return {
    ...config,
    options: {
      ...config.options,
      translations: { ru: buildRuResourceTranslation(config, title) },
    },
  };
}

/**
 * Breadcrumbs translate a custom action by its name without the resource id,
 * so custom action labels also have to be global.
 */
export function collectActionLabels(configs: ResourceConfig[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const config of configs) {
    for (const [name, options] of Object.entries(config.options.actions ?? {})) {
      if (options?.label) result[name] = options.label;
    }
  }
  return result;
}
