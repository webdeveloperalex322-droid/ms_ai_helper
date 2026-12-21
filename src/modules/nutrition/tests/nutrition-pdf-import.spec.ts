import { describe, it, expect, vi } from 'vitest';
import {
  MAX_PDF_BYTES,
  NutritionPdfImportError,
  NutritionPdfImportService,
  validatePdfInput,
  type ActiveNutritionDocument,
} from '../services/nutrition-pdf-import.service';
import type { PdfSnapshotResult } from '../pdf/pdf-snapshot';
import type { SnapshotItem } from '../snapshot';

const PDF = new Uint8Array(Buffer.from('%PDF-1.7 test'));
const RN = 'A79C5050-1EE7-11EB-9B6E-05B5FC40DF2A';

const item = (name: string): SnapshotItem =>
  ({
    section: 'Супы',
    name,
    protein: 5.7,
    fat: 3.2,
    carbs: 4.5,
    kcal: 74,
    kj: 310,
    composition: 'бульон',
    net_weight_g: 300,
    net_weight_raw: '300',
    page: 60,
  }) as unknown as SnapshotItem;

function parsed(items: number, skipped = 0): PdfSnapshotResult {
  return {
    snapshot: {
      version: 1,
      title: 'x.pdf',
      source_url: 'https://disk.yandex.ru/i/WFSfmU64C_wv7g',
      document_date: '2024-01-17',
      file_hash: 'sha256:abc',
      extracted_at: '2026-12-21T00:00:00Z',
      items: Array.from({ length: items }, (_, i) => item(`Блюдо ${i}`)),
      skipped: Array.from({ length: skipped }, (_, i) => ({
        page: 45,
        reason: 'no_name',
        raw: `строка ${i}`,
      })),
      suspicious: [],
    },
    pages: 126,
    sections: { Супы: items },
  } as PdfSnapshotResult;
}

const report = {
  action: 'inserted' as const,
  documentId: 'doc-new',
  replacedDocumentId: 'doc-old',
  replacedItems: 248,
  items: 100,
  durationMs: 12,
  match: {
    cityName: null,
    products: 282,
    exact: 70,
    fuzzy: 4,
    alias: 0,
    variants: 17,
    unmatched: 208,
    fuzzyPairs: [{ product: 'Цезарь ролл запеченный', item: 'Цезарь роль запеченный', score: 1 }],
    unmatchedNames: ['Онигири'],
  },
};

const ACTIVE: ActiveNutritionDocument = {
  id: 'doc-old',
  title: 'old.pdf',
  date: '2024-01-17',
  items: 248,
  incomplete: 23,
  importedAt: null,
  fileHash: 'sha256:abc',
  sourceUrl: 'https://example.test/doc',
  aliases: { 'Сет Мой любимый Одинцово нью': null },
};

class TestService extends NutritionPdfImportService {
  parseResult: PdfSnapshotResult = parsed(100);
  active: ActiveNutritionDocument | null = ACTIVE;
  parseCalls: Array<{ title: string; date: string; sourceUrl: string }> = [];
  gate: Promise<void> | null = null;

  constructor() {
    super({} as any);
    this.importer = { importSnapshot: vi.fn(async () => report) } as any;
    this.jobs = {
      create: vi.fn(async () => ({ id: 'job-1' })),
      markSuccess: vi.fn(async () => undefined),
      markFailed: vi.fn(async () => undefined),
      markPartialFailed: vi.fn(async () => undefined),
    } as any;
  }
  protected async parse(_bytes: Uint8Array, meta: any) {
    this.parseCalls.push(meta);
    if (this.gate) await this.gate;
    return this.parseResult;
  }
  protected async activeDocument() {
    return this.active;
  }
}

const input = (over: Record<string, unknown> = {}) => ({
  bytes: PDF,
  fileName: 'Информация для потребителя СМ РФ 17.01.2024.pdf',
  date: '2024-01-17',
  rn: RN,
  ...over,
});

describe('NutritionPdfImportService.importPdf', () => {
  it('replaces the reference with force and keeps the aliases', async () => {
    const svc = new TestService();
    const result = await svc.importPdf(input());

    expect(svc.parseCalls[0]).toEqual({
      title: 'Информация для потребителя СМ РФ 17.01.2024.pdf',
      date: '2024-01-17',
      sourceUrl: 'https://example.test/doc',
    });
    expect((svc as any).importer.importSnapshot).toHaveBeenCalledWith(
      svc.parseResult.snapshot,
      expect.objectContaining({ rn: RN, force: true, dryRun: false, aliases: ACTIVE.aliases }),
    );
    expect(result).toMatchObject({
      source: 'admin',
      imported: 100,
      documentId: 'doc-new',
      exact: 70,
      fuzzy: 4,
      unmatchedNames: ['Онигири'],
      pages: 126,
    });
    const jobs = (svc as any).jobs;
    expect(jobs.create).toHaveBeenCalledWith(
      expect.objectContaining({ jobType: 'nutrition_import', rn: RN, status: 'running' }),
    );
    expect(jobs.markSuccess).toHaveBeenCalledWith(
      'job-1',
      expect.objectContaining({ source: 'admin', fuzzyPairs: report.match.fuzzyPairs }),
    );
  });

  it('first import: no aliases, default source link', async () => {
    const svc = new TestService();
    svc.active = null;
    await svc.importPdf(input());
    expect(svc.parseCalls[0].sourceUrl).toBe('https://disk.yandex.ru/i/WFSfmU64C_wv7g');
    expect((svc as any).importer.importSnapshot).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ aliases: {} }),
    );
  });

  it.each([
    ['not a PDF', { bytes: new Uint8Array(Buffer.from('{"a":1}')) }, 'не похож на PDF'],
    ['empty file', { bytes: new Uint8Array() }, 'пустой'],
    ['no date', { date: '' }, 'дату документа'],
    ['future date', { date: '2999-01-01' }, 'позже сегодняшней'],
  ])('refuses %s without touching the data', async (_name, over, message) => {
    const svc = new TestService();
    await expect(svc.importPdf(input(over))).rejects.toThrow(message);
    expect((svc as any).importer.importSnapshot).not.toHaveBeenCalled();
    expect((svc as any).jobs.markFailed).toHaveBeenCalledWith(
      'job-1',
      expect.stringContaining(message),
    );
  });

  it('refuses a PDF without the table', async () => {
    const svc = new TestService();
    svc.parseResult = parsed(0);
    await expect(svc.importPdf(input())).rejects.toThrow('не найдена таблица');
    expect((svc as any).importer.importSnapshot).not.toHaveBeenCalled();
  });

  it('refuses when more than 5 % of rows are lost', async () => {
    const svc = new TestService();
    svc.parseResult = parsed(90, 10);
    await expect(svc.importPdf(input())).rejects.toThrow('Не разобрано 10 строк из 100');
    expect((svc as any).importer.importSnapshot).not.toHaveBeenCalled();
  });

  it('5 % or less is fine', async () => {
    const svc = new TestService();
    svc.parseResult = parsed(95, 5);
    await expect(svc.importPdf(input())).resolves.toMatchObject({ skipped: 5 });
  });

  it('a second run while one is going is refused as busy', async () => {
    const svc = new TestService();
    let release!: () => void;
    svc.gate = new Promise((r) => (release = r));
    const first = svc.importPdf(input());
    await vi.waitFor(() => expect(svc.parseCalls).toHaveLength(1));
    const err = await svc.importPdf(input()).catch((e) => e);
    expect(err).toBeInstanceOf(NutritionPdfImportError);
    expect(err.code).toBe('busy');
    release();
    await first;
    expect(svc.isRunning).toBe(false);
  });
});

describe('validatePdfInput', () => {
  it('refuses files over the limit', () => {
    const big = new Uint8Array(MAX_PDF_BYTES + 1);
    big.set(Buffer.from('%PDF-'));
    expect(() => validatePdfInput(input({ bytes: big }) as any)).toThrow('больше 10 МБ');
  });
});
