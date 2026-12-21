import { describe, expect, it } from 'vitest';
import { mkdtemp, readFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  NutritionSnapshotError,
  readNutritionSnapshot,
  validateNutritionSnapshot,
  writeNutritionSnapshot,
  type NutritionSnapshot,
} from '../snapshot';

const valid: NutritionSnapshot = {
  version: 1,
  title: 'Информация для потребителя СМ РФ 17.01.2024.pdf',
  source_url: 'https://disk.yandex.ru/i/x',
  document_date: '2024-01-17',
  file_hash: 'sha256:abc',
  extracted_at: '2026-12-21T00:00:00.000Z',
  items: [
    {
      page: 61,
      section: 'Горячие закуски, супы',
      name: 'Суп Том Ям',
      protein: 4,
      fat: 5,
      carbs: 4,
      kcal: 74,
      kj: 309.8,
      composition: 'бульон (вода, кокосовое молоко)',
      net_weight_g: 300,
      net_weight_raw: '300',
    },
  ],
  skipped: [],
  suspicious: [],
};

describe('nutrition snapshot', () => {
  it('accepts a valid snapshot', () => {
    expect(validateNutritionSnapshot(valid).items[0].kcal).toBe(74);
  });

  it('rejects a wrong version, a bad date and missing items', () => {
    expect(() => validateNutritionSnapshot({ ...valid, version: 2 })).toThrow(
      NutritionSnapshotError,
    );
    expect(() => validateNutritionSnapshot({ ...valid, document_date: '17.01.2024' })).toThrow(
      /YYYY-MM-DD/,
    );
    expect(() => validateNutritionSnapshot({ ...valid, items: undefined })).toThrow(/items/);
  });

  it('rejects an item with a figure stored as text', () => {
    const bad = { ...valid, items: [{ ...valid.items[0], kcal: '74' }] };
    expect(() => validateNutritionSnapshot(bad)).toThrow(/items\[0\].*kcal/);
  });

  it('round-trips through a file', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'nutri-'));
    const path = join(dir, 'sub', 'snap.json');
    await writeNutritionSnapshot(path, valid);
    expect(JSON.parse(await readFile(path, 'utf-8')).title).toBe(valid.title);
    expect((await readNutritionSnapshot(path)).items).toHaveLength(1);
  });
});
