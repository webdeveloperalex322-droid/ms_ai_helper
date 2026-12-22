import { describe, expect, it } from 'vitest';
import {
  NutritionReferenceService,
  VERSION_CHECK_MS,
  type NutritionDocumentInfo,
  type NutritionItem,
} from '../services/nutrition-reference.service';
import { normalizeName } from '../name-normalizer';

function item(name: string, kcal: number, extra: Partial<NutritionItem> = {}): NutritionItem {
  const n = normalizeName(name);
  return {
    id: `id-${name}`,
    name,
    section: 'Роллы',
    normalized: n.normalized,
    sizeCm: n.sizeCm,
    inSet: n.inSet,
    cityMark: n.cityMark,
    protein: 6,
    fat: 7,
    carbs: 30,
    kcal,
    kj: null,
    composition: 'рис, лосось',
    compositionComplete: true,
    netWeightG: 250,
    ...extra,
  };
}

const DOC: NutritionDocumentInfo = {
  id: 'doc-1',
  title: 't',
  date: '2024-01-17',
  sourceUrl: 'https://x',
};

class TestReference extends NutritionReferenceService {
  clock = 0;
  activeId: string | null = 'doc-1';
  loads = 0;
  idReads = 0;
  failing = false;
  items: NutritionItem[] = [
    item('Филадельфия сяке', 211),
    item('Креветки панко', 280, { netWeightG: 180 }),
    item('Сет Любимый (Тюмень)', 230),
  ];

  constructor() {
    super({} as any);
  }
  protected override now() {
    return this.clock;
  }
  protected override async activeDocumentId() {
    this.idReads++;
    if (this.failing) throw new Error('db down');
    return this.activeId;
  }
  protected override async loadDocument(id: string) {
    this.loads++;
    return { doc: { ...DOC, id }, items: this.items, aliases: {} };
  }
  protected override async cityName() {
    return 'Тюмень';
  }
}

const candidates = [
  { product_id: 'p1', name: 'Ролл Филадельфия сяке', kcal: 199 },
  { product_id: 'p2', name: 'Онигири с лососем', kcal: 180, protein: 5 },
  { product_id: 'p3', name: 'Палочки для суши' },
];

describe('NutritionReferenceService', () => {
  it('has no document when nothing is loaded', async () => {
    const svc = new TestReference();
    svc.activeId = null;
    expect(await svc.document('rn')).toBeNull();
    const m = await svc.lookup({ rn: 'rn', candidates });
    expect(m.map((x) => x.source)).toEqual(['catalog', 'catalog', 'none']);
  });

  it('returns reference / catalog / none in input order', async () => {
    const svc = new TestReference();
    const m = await svc.lookup({ rn: 'rn', candidates });
    expect(m.map((x) => [x.productId, x.source])).toEqual([
      ['p1', 'reference'],
      ['p2', 'catalog'],
      ['p3', 'none'],
    ]);
    expect(m[0].items[0].kcal).toBe(211);
    expect(m[1].catalog).toEqual({ kcal: 180, protein: 5 });
  });

  it('uses the city row for its own city', async () => {
    const svc = new TestReference();
    const [m] = await svc.lookup({
      rn: 'rn',
      br: 'br',
      candidates: [{ product_id: 'p', name: 'Сет Любимый' }],
    });
    expect(m.source).toBe('reference');
  });

  it('drops the document weight when the product is another portion size', async () => {
    const svc = new TestReference();
    const [m] = await svc.lookup({
      rn: 'rn',
      candidates: [{ product_id: 'p', name: 'Креветки панко 6шт' }],
    });
    expect(m.source).toBe('reference');
    expect(m.items[0].netWeightG).toBeNull();
  });

  it('caches the document and re-reads only its id once a minute', async () => {
    const svc = new TestReference();
    await svc.lookup({ rn: 'rn', candidates });
    await svc.lookup({ rn: 'rn', candidates });
    expect(svc.loads).toBe(1);
    expect(svc.idReads).toBe(1);

    svc.clock += VERSION_CHECK_MS + 1;
    await svc.lookup({ rn: 'rn', candidates });
    expect(svc.idReads).toBe(2);
    expect(svc.loads).toBe(1);

    svc.activeId = 'doc-2';
    svc.clock += VERSION_CHECK_MS + 1;
    expect((await svc.document('rn'))!.id).toBe('doc-2');
    expect(svc.loads).toBe(2);
  });

  describe('compositions (spec 026)', () => {
    it('returns the composition of matched dishes only', async () => {
      const svc = new TestReference();
      const m = await svc.compositions('rn', null, ['Ролл Филадельфия сяке', 'Палочки для суши']);
      expect([...m.keys()]).toEqual(['Ролл Филадельфия сяке']);
      expect(m.get('Ролл Филадельфия сяке')).toEqual({ text: 'рис, лосось', complete: true });
    });

    it('leaves out a set row: it lists rolls, not ingredients', async () => {
      const svc = new TestReference();
      svc.items = [
        item('Сет Любимый', 230, { section: 'Локальные сеты', composition: 'Филадельфия' }),
      ];
      expect((await svc.compositions('rn', null, ['Сет Любимый'])).size).toBe(0);
    });

    it('marks a cut composition as incomplete', async () => {
      const svc = new TestReference();
      svc.items = [item('Филадельфия сяке', 211, { compositionComplete: false })];
      const m = await svc.compositions('rn', null, ['Филадельфия сяке']);
      expect(m.get('Филадельфия сяке')?.complete).toBe(false);
    });

    it('never throws: a database error gives an empty map', async () => {
      const svc = new TestReference();
      svc.failing = true;
      expect((await svc.compositions('rn', null, ['Филадельфия сяке'])).size).toBe(0);
    });
  });

  it('never throws: a database error falls back to the catalogue', async () => {
    const svc = new TestReference();
    svc.failing = true;
    const m = await svc.lookup({ rn: 'rn', candidates });
    expect(m.map((x) => x.source)).toEqual(['catalog', 'catalog', 'none']);
    expect(await svc.document('rn')).toBeNull();
  });
});
