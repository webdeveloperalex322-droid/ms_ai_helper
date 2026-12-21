import { describe, expect, it } from 'vitest';
import {
  NutritionImportService,
  prepareItems,
  type ActiveDocument,
} from '../services/nutrition-import.service';
import type { NutritionSnapshot, SnapshotItem } from '../snapshot';

const RN = 'rn-1';

function row(name: string, section = 'Роллы', extra: Partial<SnapshotItem> = {}): SnapshotItem {
  return {
    page: 5,
    section,
    name,
    protein: 6,
    fat: 7,
    carbs: 30,
    kcal: 210,
    kj: 880,
    composition: 'рис (рис, уксус), лосось',
    net_weight_g: 250,
    net_weight_raw: '250',
    ...extra,
  };
}

function snapshot(items: SnapshotItem[], hash = 'sha256:a'): NutritionSnapshot {
  return {
    version: 1,
    title: 'Информация для потребителя.pdf',
    source_url: 'https://disk.yandex.ru/i/x',
    document_date: '2024-01-17',
    file_hash: hash,
    extracted_at: '',
    items,
    skipped: [],
    suspicious: [],
  };
}

class TestImport extends NutritionImportService {
  active: ActiveDocument | null = null;
  catalog: string[] = [];
  writes: Array<{ rn: string; items: number }> = [];

  constructor() {
    super({} as any);
  }
  protected override async activeDocument() {
    return this.active;
  }
  protected override async catalogNames() {
    return this.catalog;
  }
  protected override async cityName() {
    return 'Тюмень';
  }
  protected override async replaceDocument(
    rn: string,
    _s: NutritionSnapshot,
    aliases: Record<string, string | null>,
    prepared: unknown[],
  ) {
    this.writes.push({ rn, items: prepared.length });
    this.active = {
      id: `doc-${this.writes.length}`,
      fileHash: _s.file_hash,
      aliases,
      itemsCount: prepared.length,
    };
    return this.active.id;
  }
}

const SNAP = snapshot([
  row('Филадельфия сяке'),
  row('Краб фри темпура'),
  row('Пицца Арабская', 'Пицца 23 см'),
  row('Пицца Арабская', 'Пицца 30 см'),
  row('Тортилья Эби', 'Кесадилья', { composition: 'тортилья (мука, вода' }),
]);

describe('NutritionImportService', () => {
  it('writes nothing on a dry run and still reports the match', async () => {
    const svc = new TestImport();
    svc.catalog = [
      'Ролл Филадельфия сяке',
      'Ролл Краб фри темпура',
      'Пицца Арабская',
      'Онигири с лососем',
    ];
    const r = await svc.importSnapshot(SNAP, {
      rn: RN,
      aliases: {},
      br: 'br',
      dryRun: true,
      force: false,
    });
    expect(r.action).toBe('dry-run');
    expect(svc.writes).toEqual([]);
    expect(r.match).toMatchObject({
      cityName: 'Тюмень',
      products: 4,
      exact: 3,
      unmatched: 1,
      variants: 1,
    });
    expect(r.match.unmatchedNames).toEqual(['Онигири с лососем']);
  });

  it('inserts, then skips the same file, then replaces with --force', async () => {
    const svc = new TestImport();
    const opts = { rn: RN, aliases: {}, dryRun: false, force: false };
    expect((await svc.importSnapshot(SNAP, opts)).action).toBe('inserted');
    const again = await svc.importSnapshot(SNAP, opts);
    expect(again.action).toBe('skipped');
    expect(svc.writes).toHaveLength(1);
    const forced = await svc.importSnapshot(SNAP, { ...opts, force: true });
    expect(forced.action).toBe('inserted');
    expect(forced.replacedDocumentId).toBe('doc-1');
    expect(svc.writes).toHaveLength(2);
  });

  it('re-imports when only the aliases changed', async () => {
    const svc = new TestImport();
    const opts = { rn: RN, aliases: {}, dryRun: false, force: false };
    await svc.importSnapshot(SNAP, opts);
    const r = await svc.importSnapshot(SNAP, {
      ...opts,
      aliases: { 'Ролл Краб фри темпура': null },
    });
    expect(r.action).toBe('inserted');
  });

  it('lists every fuzzy pair for review', async () => {
    const svc = new TestImport();
    svc.catalog = ['Ролл Филадельфия сяки'];
    const r = await svc.importSnapshot(SNAP, { rn: RN, aliases: {}, dryRun: true, force: false });
    expect(r.match.fuzzyPairs).toEqual([
      { product: 'Ролл Филадельфия сяки', item: 'Филадельфия сяке', score: 1 },
    ]);
  });
});

describe('prepareItems', () => {
  it('takes the size from the section and flags a cut composition', () => {
    const items = prepareItems(SNAP);
    expect(items[3]).toMatchObject({ normalizedName: 'пицца арабская', sizeCm: 30, kcal: '210' });
    expect(items[0].compositionComplete).toBe(true);
    expect(items[4].compositionComplete).toBe(false);
  });
});
