# Data Model: Справочник калорийности и состава

**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

Две новые таблицы в `src/database/schema/nutrition.ts`, re-export из `index.ts`, миграция через `pnpm db:generate`. Существующие таблицы не меняются.

## nutrition_documents

Одна загруженная версия документа «Информация для потребителя» для торговой сети.

| Поле | Тип | Правила |
|---|---|---|
| `id` | uuid PK | defaultRandom |
| `rn` | uuid NOT NULL | торговая сеть |
| `title` | text NOT NULL | имя исходного файла |
| `source_url` | text NOT NULL | ссылка из футера (Яндекс.Диск) |
| `document_date` | date NOT NULL | дата актуальности, `2024-01-17`; показывается гостю |
| `file_hash` | text NOT NULL | sha256 PDF: повторный импорт того же файла ничего не меняет |
| `items_count` | integer NOT NULL | |
| `aliases` | jsonb NOT NULL default `{}` | `{ catalogName: itemName \| null }` из `aliases.json` на момент импорта |
| `is_active` | boolean NOT NULL default true | у `rn` не больше одного активного документа |
| `imported_at` | timestamp NOT NULL defaultNow | |

Индексы: partial unique `(rn) WHERE is_active`.

**Переходы состояний**: импорт в одной транзакции: insert нового документа и позиций → старый активный документ этого `rn` удаляется (позиции каскадом) → новый `is_active = true`. Читатели видят старую или новую версию целиком (FR-004). `--dry-run` ничего не пишет.

## nutrition_items

Строка таблицы документа.

| Поле | Тип | Правила |
|---|---|---|
| `id` | uuid PK | |
| `document_id` | uuid FK → nutrition_documents ON DELETE CASCADE | |
| `section` | text NOT NULL | «Роллы», «Пицца 30 см»… без хвоста «Условия хранения» |
| `name` | text NOT NULL | исходное название, как в документе |
| `normalized_name` | text NOT NULL | результат нормализатора R4 (без размера) |
| `city_mark` | text NULL | «Самара», «Химки» — из скобок/хвоста названия |
| `size_cm` | integer NULL | 23 / 30 / 35 для пиццы |
| `in_set` | boolean NOT NULL default false | «в сет» |
| `protein` / `fat` / `carbs` | numeric(6,2) NOT NULL | на 100 г |
| `kcal` | numeric(7,2) NOT NULL | на 100 г |
| `kj` | numeric(8,2) NULL | на 100 г |
| `composition` | text NOT NULL | полный состав одной строкой |
| `net_weight_g` | integer NULL | первое число массы |
| `net_weight_raw` | text NULL | `330/10/30`, как в документе |
| `page` | integer NOT NULL | страница PDF для отчёта и проверки |

Индексы: `(document_id, normalized_name)`.

Валидация при импорте: обязательны `name`, `kcal`, `protein`, `fat`, `carbs`, `composition`. Без них строка попадает в отчёт как `skipped`. Значения вне диапазона (БЖУ > 100, ккал > 900) попадают в отчёт как `suspicious`, но загружаются.

## Снимок `data/nutrition/<date>.json` (вход `nutrition:import`)

```jsonc
{
  "version": 1,
  "title": "Информация для потребителя СМ РФ 17.01.2024.pdf",
  "source_url": "https://disk.yandex.ru/i/WFSfmU64C_wv7g",
  "document_date": "2024-01-17",
  "file_hash": "sha256:…",
  "extracted_at": "2026-12-21T…",
  "items": [
    { "page": 61, "section": "Горячие закуски, супы", "name": "Суп Том Ям",
      "protein": 4, "fat": 5, "carbs": 4, "kcal": 74, "kj": 309.8,
      "composition": "бульон (вода, кокосовое молоко, …)", "net_weight_raw": "…" }
  ],
  "skipped": [ { "page": 55, "reason": "no_weight", "raw": "…" } ]
}
```

`normalized_name`, `city_mark`, `size_cm`, `in_set` вычисляются при импорте, а не при извлечении. Поэтому правку нормализатора подхватывает повторный импорт без нового разбора PDF.

## Рантайм-объекты (без таблиц)

- **NutritionMatch** — `{ productId, source: 'reference' | 'catalog' | 'none', items: NutritionItem[], catalog?: { kcal, protein, fat, carbs, weight } }`. При `reference` у элемента `items` больше одного, только если это варианты размера.
- **NutritionIndex** — кеш на `rn`: `documentId`, `documentDate`, `sourceUrl`, `Map<normalized_name, NutritionItem[]>`, aliases. Перечитывается, если сменился активный `document_id` (проверка не чаще раза в 60 с).
