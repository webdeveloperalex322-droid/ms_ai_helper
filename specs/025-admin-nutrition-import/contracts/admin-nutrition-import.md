# Contract: импорт справочника из админки

## POST /admin/api/nutrition/import

- Авторизация: cookie сессии AdminJS. Нет сессии → `401 {"error":"Нужно войти в админку"}`.
- Заголовок `Content-Type: application/pdf`, тело — байты файла, ≤ 10 МБ (больше → `413`).
- Query: `date=YYYY-MM-DD` (обязательно), `name=<имя файла>` (необязательно, по умолчанию `document.pdf`).

Ответы:

| Код | Когда | Тело |
|-----|-------|------|
| 200 | импорт выполнен | `{ "ok": true, "result": NutritionPdfImportResult }` |
| 400 | не PDF, нет/неверная дата, нет таблицы, пропущено > 5 % | `{ "ok": false, "error": "<причина>" }` |
| 409 | импорт уже идёт | `{ "ok": false, "error": "Импорт уже идёт, дождитесь окончания" }` |
| 500 | ошибка записи | `{ "ok": false, "error": "<текст>" }`, прежний справочник действует |

`NutritionPdfImportResult` — поля `import_jobs.stats` из [data-model.md](../data-model.md) плюс `durationMs`.

## Действие ресурса `nutrition_documents` → `import`

GET (из компонента через `ApiClient.resourceAction`) возвращает:

```json
{ "status": {
    "current": { "id": "…", "title": "…", "date": "2024-01-17", "items": 248,
                 "incomplete": 23, "importedAt": "…", "fileHash": "sha256:…" } | null,
    "lastJob": { "status": "success|failed|running", "startedAt": "…", "finishedAt": "…",
                 "error": null, "stats": { … } } | null,
    "maxBytes": 10485760 } }
```
