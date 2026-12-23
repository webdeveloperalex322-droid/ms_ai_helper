import { describe, it, expect } from 'vitest';
import {
  buildRuResourceTranslation,
  collectActionLabels,
  localizeResource,
} from '../locale/localize-resource';
import { importJobsResource } from '../resources/import-jobs.resource';
import { productsResource } from '../resources/products.resource';
import { ruBaseTranslation } from '../locale/ru';
import { readFileSync } from 'node:fs';
import * as path from 'node:path';

// Same shape as @adminjs/sql's ResourceMetadata.
const fakeDb = { table: (tableName: string) => ({ tableName }) };

describe('localizeResource', () => {
  it('turns property labels into resource translations', () => {
    const config = localizeResource(productsResource(fakeDb), 'Товары');
    const ru = config.options.translations.ru;

    expect(ru.labels.products).toBe('Товары');
    expect(ru.properties.name).toBe('Название');
    expect(ru.properties.is_active).toBe('Активен');
    expect(ru.labels.is_active).toEqual({ true: 'Да', false: 'Нет' });
  });

  it('keeps the rest of the resource options untouched', () => {
    const original = productsResource(fakeDb);
    const config = localizeResource(original, 'Товары');
    expect(config.resource).toBe(original.resource);
    expect(config.options.listProperties).toEqual(original.options.listProperties);
  });

  it('translates custom actions and enum values of import jobs', () => {
    const config = importJobsResource(fakeDb, {} as any, {} as any, {} as any, {} as any, 'rn');
    const ru = buildRuResourceTranslation(config, 'Задания импорта');

    expect(ru.actions['trigger-city-import']).toBe('Запустить импорт городов');
    expect(ru.labels.status).toMatchObject({ Выполняется: 'Выполняется' });
    expect(collectActionLabels([config])).toMatchObject({
      'trigger-product-import': 'Запустить импорт товаров',
    });
  });

  it('throws when the resource has no id', () => {
    expect(() => localizeResource({ resource: {}, options: {} }, 'X')).toThrow();
  });
});

describe('ruBaseTranslation', () => {
  it('has no resources key that would wipe per-resource translations', () => {
    expect(ruBaseTranslation).not.toHaveProperty('resources');
  });

  it('covers every key of the AdminJS English bundle', () => {
    const enPath = path.resolve(
      process.cwd(),
      'node_modules/adminjs/lib/locale/en/translation.json',
    );
    const en = JSON.parse(readFileSync(enPath, 'utf8'));
    const keys = (obj: any, prefix = ''): string[] =>
      Object.entries(obj).flatMap(([k, v]) =>
        v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
      );
    const ruKeys = new Set(keys(ruBaseTranslation));
    const missing = keys(en)
      .filter((k) => !k.startsWith('components.LanguageSelector.'))
      // `_plural` is the i18next v3 form; Russian uses _one/_few/_many/_other.
      .map((k) => k.replace(/_plural$/, '_other'))
      .filter((k) => !ruKeys.has(k));
    expect(missing).toEqual([]);
  });
});
