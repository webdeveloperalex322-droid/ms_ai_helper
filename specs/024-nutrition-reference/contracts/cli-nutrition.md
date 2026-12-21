# Contract: `pnpm nutrition:extract` и `pnpm nutrition:import`

## `pnpm nutrition:extract`

Разбирает PDF «Информация для потребителя» в снимок JSON ([data-model → снимок](../data-model.md#снимок-datanutritiondatejson-вход-nutritionimport)). Работает локально и требует `pdfjs-dist` (devDependency). БД не трогает.

```
pnpm nutrition:extract <file.pdf> --out data/nutrition/<date>.json
    [--source-url <url>] [--date YYYY-MM-DD] [--from-url <yandex-disk-public-link>] [--help]
```

| Параметр | Смысл |
|---|---|
| `<file.pdf>` | путь к PDF; не нужен при `--from-url` |
| `--out` | путь снимка (обязателен) |
| `--source-url` | ссылка для гостя; по умолчанию `https://disk.yandex.ru/i/WFSfmU64C_wv7g` |
| `--date` | дата актуальности; по умолчанию берётся из имени файла (`DD.MM.YYYY`), а если её там нет — ошибка |
| `--from-url` | скачать файл по публичной ссылке Яндекс.Диска (публичный API), затем разобрать |

**Отчёт** (stdout):

```
Nutrition extract
  file:  consumer-info-2024-01-17.pdf  (126 pages, sha256:ab12…)
  date:  2024-01-17
  sections: Сеты 5, Локальные сеты 7, Роллы 17, Горячие роллы 28, … Пицца 35 см 21
items: 224   skipped: 3   suspicious: 1
  skipped  p.55  no_weight   «Суши-пицца с курицей …»
  suspicious p.30 kcal=2430  «…»
```

**Коды возврата**: `0` — снимок записан; `1` — файл не читается или не найден ни один заголовок таблицы; `3` — снимок записан, но `skipped > 5%` позиций (SC-001).

## `pnpm nutrition:import`

Загружает снимок в `nutrition_documents` / `nutrition_items`, заменяя активную версию сети. Печатает отчёт сопоставления с каталогом. pdfjs не нужен; на проде запускается одноразовым runner'ом в контейнере приложения, как `site-import.cjs`.

```
pnpm nutrition:import <snapshot.json> [--rn <uuid>] [--aliases data/nutrition/aliases.json]
    [--br <uuid>] [--dry-run] [--force] [--help]
```

| Параметр | Смысл |
|---|---|
| `<snapshot.json>` | снимок (обязателен) |
| `--rn` | сеть; по умолчанию `DEFAULT_RN` |
| `--aliases` | ручные псевдонимы; по умолчанию `data/nutrition/aliases.json`, если файл есть |
| `--br` | город для отчёта сопоставления; без него отчёт идёт по всем товарам сети |
| `--dry-run` | разобрать, нормализовать, сопоставить и напечатать отчёт без записи |
| `--force` | импортировать, даже если `file_hash` и aliases совпадают с активной версией |

**Правило пропуска**: если `file_hash` и `aliases` совпали с активным документом `rn`, импорт пропускается (`skipped`), код 0.

**Отчёт** (stdout):

```
Nutrition import
  snapshot: data/nutrition/2024-01-17.json  (224 items, 2024-01-17)
  rn:       a79c5050-…   mode: replace (old document 3f2…, 224 items)
catalog match (Тюмень, 183 products):
  exact 41   fuzzy 6   alias 3   variants(size) 21   unmatched 133
  fuzzy   «Ролл Краб фри темпура» → «Краб фри темпура» (0.75)
  unmatched «Онигири с лососем», «Трайфл с курицей», …
document: inserted 224 items, old document removed
```

Нечёткие совпадения печатаются все: их проверяет человек (SC-004). Неверные пары запрещаются через `aliases.json` (`"<товар>": null`).

**Коды возврата**: `0` — успех или пропуск; `1` — снимок невалиден (нет `version`, `document_date`, `items`), ошибка БД, транзакция откатилась.

**Учёт**: прогон без `--dry-run` пишет `import_jobs` с типом `nutrition_import` через `runTrackedJob()`, и он виден на главной админки (023).

**Модули**: argv → `parseNutritionArgs()`; разбор PDF → `NutritionPdfParser.parse(bytes)` (`src/modules/nutrition/pdf/`); импорт → `NutritionImportService.importSnapshot(snapshot, { rn, aliases, dryRun, force })`; отчёт сопоставления → `NutritionMatcher` (тот же, что в рантайме).
