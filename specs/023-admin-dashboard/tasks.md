# Tasks: Главная админки — метрики и история

- [x] T001 `runTrackedJob()` + тесты
- [x] T002 `rag_index`: итог из отчёта + тесты, подключить в `scripts/rag-index-all.ts`
- [x] T003 `site_import`: итог из отчёта + тесты, подключить в `scripts/site-import.ts`
- [x] T004 `buildDashboard()` + тесты
- [x] T005 `AdminDashboardService` (SQL-агрегаты)
- [x] T006 Компонент `dashboard.tsx`, подключение в `AdminModule`
- [x] T007 Проверка на локальной базе (2026-12-21): главная открывается в headless Edge без ошибок, фильтр города работает, запуски `rag_index` и `site_import` видны в истории; найдено и исправлено: сдвиг времени UTC, медленный запрос покрытия, округление 99,97 % до 100 %
