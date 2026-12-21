# Data Model: Импорт справочника КБЖУ из админки

Схема БД не меняется. Используются таблицы спецификации 024 и `import_jobs`.

## nutrition_documents (существующая)

Ресурс админки «Справочник КБЖУ». Только просмотр: список/карточка, без создания, правки и удаления. Поля в списке: `title` (имя файла), `document_date`, `items_count`, `is_active`, `imported_at`. `file_hash` — контрольная сумма файла (FR-013).

## import_jobs.stats для `job_type = 'nutrition_import'`

```json
{
  "source": "admin",              // или "cli"
  "fileName": "Информация для потребителя СМ РФ 17.01.2024.pdf",
  "documentDate": "2024-01-17",
  "documentId": "…",
  "imported": 248, "total": 248,
  "skipped": 5,  "suspicious": 25,
  "matched": 74, "unmatched": 208,
  "exact": 70, "fuzzy": 4, "alias": 0, "variants": 17, "products": 282,
  "skippedRows":    [{ "page": 45, "reason": "no_name", "raw": "…" }],
  "suspiciousRows": [{ "page": 30, "reason": "composition_cut", "raw": "…" }],
  "fuzzyPairs":     [{ "product": "Цезарь ролл запеченный", "item": "Цезарь роль запеченный", "score": 1 }],
  "unmatchedNames": ["…"]
}
```

Списки обрезаются до 300 элементов. При отказе `status = 'failed'`, `error` — текст причины для администратора.
