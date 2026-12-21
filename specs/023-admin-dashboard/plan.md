# Plan: Главная админки — метрики и история

## Решения

- **Запись заданий из скриптов** — общий хелпер `runTrackedJob()` (`src/modules/catalog-import/job-tracking.ts`): создаёт строку `running`, выполняет работу, по результату ставит итог через `ImportJobService`. Ошибки записи глотаются с предупреждением. Перевод отчётов в итог — чистые функции рядом с модулями: `ragIndexJobOutcome()` (`rag/bulk-index-job.ts`), `siteImportJobOutcome()` (`site-knowledge/import-job.ts`).
- **Dashboard** — `AdminDashboardService` (`src/modules/admin/dashboard/`): несколько агрегирующих SQL-запросов (`db.execute(sql…)`), затем чистая функция `buildDashboard()` собирает карточки, таблицу городов, свежесть, график, плашки и заголовок. Тестируется без БД.
- **UI** — `components/dashboard.tsx`, обычный React с инлайн-стилями (как остальные компоненты), данные через `ApiClient.getDashboard({ params })`. Вид — по макету `docs/mockups/admin-dashboard.html`.
- **Дни графика** — по локальному времени сервера (как хранятся `timestamp` без зоны).
- Схема и миграции не меняются.

## Файлы

- `src/modules/catalog-import/job-tracking.ts` (+spec)
- `src/modules/rag/bulk-index-job.ts` (+spec), `scripts/rag-index-all.ts`
- `src/modules/site-knowledge/import-job.ts` (+spec), `scripts/site-import.ts`
- `src/modules/admin/dashboard/dashboard.service.ts`, `dashboard.builder.ts` (+spec), `dashboard.types.ts`
- `src/modules/admin/components/dashboard.tsx`, `src/modules/admin/admin.module.ts`
- `src/config/configuration.ts` — экспорт `DEFAULT_RN_FALLBACK` для скриптов
