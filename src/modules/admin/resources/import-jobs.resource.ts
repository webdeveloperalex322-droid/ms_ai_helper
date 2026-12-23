import { CityImportService } from '../../catalog-import/services/city-import.service';
import { ProductImportService } from '../../catalog-import/services/product-import.service';
import { CategoryImportService } from '../../catalog-import/services/category-import.service';
import { AttributeImportService } from '../../catalog-import/services/attribute-import.service';
import {
  createCityImportAction,
  createProductImportAction,
  createCategoryImportAction,
  createAttributeImportAction,
} from '../actions/trigger-import.action';

export function importJobsResource(
  db: any,
  cityImportService: CityImportService,
  productImportService: ProductImportService,
  categoryImportService: CategoryImportService,
  attributeImportService: AttributeImportService,
  defaultRn: string,
) {
  return {
    resource: db.table('import_jobs'),
    options: {
      navigation: { name: 'Импорт', icon: 'Upload' },
      actions: {
        new: { isAccessible: false },
        edit: { isAccessible: false },
        // Enabled so operators can cancel a running import: deleting the job row is
        // the cancellation signal the import loop polls for (ImportJobService.exists).
        delete: { isAccessible: true },
        'trigger-city-import': createCityImportAction(cityImportService, defaultRn),
        'trigger-category-import': createCategoryImportAction(categoryImportService, defaultRn),
        'trigger-product-import': createProductImportAction(productImportService, defaultRn),
        'trigger-attribute-import': createAttributeImportAction(attributeImportService, defaultRn),
      },
      listProperties: ['job_type', 'rn', 'br', 'status', 'started_at', 'finished_at'],
      filterProperties: ['job_type', 'status', 'rn'],
      showProperties: [
        'id',
        'job_type',
        'rn',
        'br',
        'target',
        'status',
        'started_at',
        'finished_at',
        'stats',
        'error',
      ],
      properties: {
        id: { label: 'ID' },
        job_type: {
          label: 'Тип задания',
          availableValues: [
            { value: 'city_import', label: 'Импорт городов' },
            { value: 'category_import', label: 'Импорт категорий' },
            { value: 'product_import', label: 'Импорт товаров' },
            { value: 'attribute_import', label: 'Импорт атрибутов' },
            { value: 'nutrition_import', label: 'Импорт КБЖУ' },
            { value: 'rag_index', label: 'Индексация RAG' },
          ],
        },
        rn: { label: 'Торговая сеть (rn)' },
        br: { label: 'Город (br)' },
        target: { label: 'Платформа' },
        status: {
          label: 'Статус',
          availableValues: [
            { value: 'running', label: 'Выполняется' },
            { value: 'success', label: 'Успешно' },
            { value: 'completed', label: 'Завершено' },
            { value: 'partial_failed', label: 'Частично с ошибками' },
            { value: 'failed', label: 'Ошибка' },
          ],
        },
        started_at: { label: 'Запущено' },
        finished_at: { label: 'Завершено' },
        stats: { label: 'Статистика (JSON)', type: 'textarea' },
        error: { label: 'Ошибка' },
      },
    },
  };
}
