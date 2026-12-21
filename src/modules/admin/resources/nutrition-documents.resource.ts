import type { NutritionPdfImportService } from '../../nutrition/services/nutrition-pdf-import.service';

/**
 * «Настройки → Справочник КБЖУ» (spec 025): the network's nutrition documents,
 * read-only, plus the «Импортировать» page. The upload itself goes to
 * POST /admin/api/nutrition/import; the action handler only reports status.
 */
export function nutritionDocumentsResource(
  db: any,
  service: NutritionPdfImportService,
  defaultRn: string,
  components: { nutritionImport: string },
) {
  return {
    resource: db.table('nutrition_documents'),
    options: {
      navigation: { name: 'Настройки', icon: 'Settings' },
      actions: {
        new: { isAccessible: false },
        edit: { isAccessible: false },
        delete: { isAccessible: false },
        bulkDelete: { isAccessible: false },
        import: {
          actionType: 'resource',
          icon: 'Upload',
          label: 'Импортировать',
          component: components.nutritionImport,
          showInDrawer: false,
          isAccessible: true,
          handler: async () => ({ status: await service.status(defaultRn) }),
        },
      },
      listProperties: ['title', 'document_date', 'items_count', 'is_active', 'imported_at'],
      showProperties: [
        'title',
        'document_date',
        'items_count',
        'is_active',
        'imported_at',
        'source_url',
        'file_hash',
        'aliases',
        'rn',
      ],
      properties: {
        id: { label: 'ID' },
        rn: { label: 'Торговая сеть (rn)' },
        title: { label: 'Файл' },
        source_url: { label: 'Ссылка для гостей' },
        document_date: { label: 'Дата документа' },
        file_hash: { label: 'Контрольная сумма' },
        items_count: { label: 'Позиций' },
        aliases: { label: 'Пары названий (JSON)', type: 'textarea' },
        is_active: { label: 'Действует' },
        imported_at: { label: 'Загружен' },
      },
    },
  };
}
