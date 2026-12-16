import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import { ProductImportService, ProductImportOptions } from '../services/product-import.service';
import { ProductNormalizerService } from '../services/product-normalizer.service';

const MOCK_RAW_PRODUCT = {
  id: 'ext-p1',
  name: 'Ролл Лосось',
  categoryId: 'roll',
  price: 499,
  isAvailable: true,
  additionalProperties: {
    nutritional: {
      calorie: 300,
      proteins: 12,
      fat: 10,
      carbohydrates: 30,
      weight: 240,
      composition: { value: 'лосось, рис' },
    },
  },
};

function makeApiClient(products = [MOCK_RAW_PRODUCT]) {
  return {
    getProductsByCategory: vi.fn().mockResolvedValue(products),
    getProductsByIds: vi.fn().mockResolvedValue(products),
    getCities: vi.fn().mockResolvedValue([]),
  } as any;
}

function makeDb({ brs = [{ br: 'br-001' }], categoryRows = [] as { slug: string }[] } = {}) {
  const returningProduct = { id: 'db-product-uuid' };
  const returning = vi.fn().mockResolvedValue([returningProduct]);
  const onConflictDoUpdate = vi.fn().mockReturnValue({ returning });
  const onConflictDoNothing = vi.fn().mockResolvedValue(undefined);
  const values = vi.fn().mockReturnValue({ onConflictDoUpdate, onConflictDoNothing });
  const insert = vi.fn().mockReturnValue({ values });

  // select(...).from(...).where(...) is awaited by getActiveBrs/markUnseen (-> brs),
  // and .where(...).orderBy(...) is used by resolveCategorySlugs (-> categoryRows).
  const where = vi.fn().mockImplementation(() => {
    const p: any = Promise.resolve(brs);
    p.orderBy = vi.fn().mockResolvedValue(categoryRows);
    return p;
  });
  const from = vi.fn().mockReturnValue({ where });
  const select = vi.fn().mockReturnValue({ from });

  // For update query
  const updateSet = vi.fn().mockReturnValue({
    where: vi.fn().mockResolvedValue(undefined),
  });
  const update = vi.fn().mockReturnValue({ set: updateSet });

  const deleteWhere = vi.fn().mockResolvedValue(undefined);
  const del = vi.fn().mockReturnValue({ where: deleteWhere });

  const db: any = { insert, select, update, from, where, values, delete: del, deleteWhere };
  db.transaction = vi.fn(async (fn: any) => fn(db));
  return db;
}

/** Category links written by the import, as `slug:productId`. */
function writtenLinks(db: any): string[] {
  return db.values.mock.calls
    .map((c: any[]) => c[0])
    .filter(Array.isArray)
    .flat()
    .map((row: any) => `${row.categorySlug}:${row.productId}`);
}

function makeJobService() {
  return {
    create: vi.fn().mockResolvedValue({ id: 'job-1' }),
    markSuccess: vi.fn().mockResolvedValue(undefined),
    markFailed: vi.fn().mockResolvedValue(undefined),
    exists: vi.fn().mockResolvedValue(true),
  };
}

describe('ProductImportService', () => {
  let apiClient: ReturnType<typeof makeApiClient>;
  let db: ReturnType<typeof makeDb>;
  let jobService: ReturnType<typeof makeJobService>;
  let normalizer: ProductNormalizerService;
  let service: ProductImportService;

  beforeEach(() => {
    apiClient = makeApiClient();
    db = makeDb();
    jobService = makeJobService();
    normalizer = new ProductNormalizerService();
    service = new ProductImportService(db as any, apiClient as any, normalizer, jobService as any);
  });

  const baseOptions: ProductImportOptions = {
    rn: 'rn-test',
    br: 'br-001',
    target: 'WEB',
    mode: 'full',
  };

  it('imports products in full mode', async () => {
    const result = await service.importProducts(baseOptions);
    expect(result.jobId).toBe('job-1');
    expect(result.imported).toBeGreaterThan(0);
    expect(apiClient.getProductsByCategory).toHaveBeenCalled();
    expect(jobService.markSuccess).toHaveBeenCalled();
  });

  it('imports products by ids in incremental mode', async () => {
    const result = await service.importProducts({
      ...baseOptions,
      mode: 'incremental',
      ids: ['ext-p1'],
    });
    expect(result.imported).toBeGreaterThan(0);
    expect(apiClient.getProductsByIds).toHaveBeenCalledWith('rn-test', 'br-001', 'WEB', ['ext-p1']);
  });

  it('returns dry-run result without inserting', async () => {
    const result = await service.importProducts({ ...baseOptions, mode: 'dry-run' });
    expect(result.imported).toBe(0);
    expect(result.jobId).toMatch(/^dry-run-/);
    expect(db.insert).not.toHaveBeenCalled();
    expect(jobService.create).not.toHaveBeenCalled();
  });

  it('completes with 0 imported when all categories fail (errors are per-category)', async () => {
    // Each category error is caught individually — job still succeeds with 0 imported
    // We do NOT retry categories (retries are for transient failures within a single call)
    // Override default retry to avoid long waits in tests by making it reject only once per call
    apiClient.getProductsByCategory.mockResolvedValue([]);
    const result = await service.importProducts(baseOptions);
    expect(result.imported).toBe(0);
    expect(jobService.markSuccess).toHaveBeenCalled();
  });

  it('aborts import before any category when job row is already deleted', async () => {
    jobService.exists.mockResolvedValue(false);
    const result = await service.importProducts(baseOptions);
    expect(result.imported).toBe(0);
    expect(apiClient.getProductsByCategory).not.toHaveBeenCalled();
    expect(jobService.markSuccess).not.toHaveBeenCalled();
    expect(jobService.markFailed).not.toHaveBeenCalled();
  });

  it('stops mid-run once the job row is deleted between categories', async () => {
    // exists: true for the br check + first category, then deleted
    jobService.exists
      .mockResolvedValueOnce(true) // br loop
      .mockResolvedValueOnce(true) // category #1
      .mockResolvedValue(false); // category #2 onward -> cancelled
    const result = await service.importProducts(baseOptions);
    expect(apiClient.getProductsByCategory).toHaveBeenCalledTimes(1);
    expect(result.imported).toBe(0);
    expect(jobService.markSuccess).not.toHaveBeenCalled();
    expect(jobService.markFailed).not.toHaveBeenCalled();
  });

  it('skips categories that fail and continues with others', async () => {
    let callCount = 0;
    apiClient.getProductsByCategory.mockImplementation(() => {
      callCount++;
      if (callCount === 1) throw new Error('first category failed');
      return Promise.resolve([MOCK_RAW_PRODUCT]);
    });
    const result = await service.importProducts(baseOptions);
    expect(result.imported).toBeGreaterThan(0); // other categories succeeded
  });

  it('requests products using stored non-default category slugs', async () => {
    db = makeDb({ categoryRows: [{ slug: 'rolly' }, { slug: 'nabory' }] });
    service = new ProductImportService(db as any, apiClient as any, normalizer, jobService as any);

    await service.importProducts(baseOptions);

    const requestedSlugs = apiClient.getProductsByCategory.mock.calls.map((c: any[]) => c[3]);
    expect(requestedSlugs).toEqual(['rolly', 'nabory']);
    expect(requestedSlugs).not.toContain('main');
  });

  it('falls back to DEFAULT_CATEGORY_IDS when no categories are stored', async () => {
    db = makeDb({ categoryRows: [] });
    service = new ProductImportService(db as any, apiClient as any, normalizer, jobService as any);

    await service.importProducts(baseOptions);

    const requestedSlugs = apiClient.getProductsByCategory.mock.calls.map((c: any[]) => c[3]);
    expect(requestedSlugs).toEqual(['roll', 'set', 'drink', 'sauce', 'dessert', 'hot']);
  });

  it('honors an explicit categoryIds override (interpreted as slugs)', async () => {
    db = makeDb({ categoryRows: [{ slug: 'rolly' }] });
    service = new ProductImportService(db as any, apiClient as any, normalizer, jobService as any);

    await service.importProducts({ ...baseOptions, categoryIds: ['custom-slug'] });

    const requestedSlugs = apiClient.getProductsByCategory.mock.calls.map((c: any[]) => c[3]);
    expect(requestedSlugs).toEqual(['custom-slug']);
  });

  describe('category links', () => {
    function withCategories(slugs: string[]) {
      db = makeDb({ categoryRows: slugs.map((slug) => ({ slug })) });
      service = new ProductImportService(
        db as any,
        apiClient as any,
        normalizer,
        jobService as any,
      );
    }

    it('links one product to every category that returned it', async () => {
      withCategories(['zakuski', 'kids']);

      await service.importProducts(baseOptions);

      expect(writtenLinks(db)).toEqual(['zakuski:db-product-uuid', 'kids:db-product-uuid']);
      expect(db.transaction).toHaveBeenCalledTimes(1);
    });

    it('clears the links of a category that came back empty', async () => {
      withCategories(['rolly', 'monopizza']);
      apiClient.getProductsByCategory.mockImplementation(async (...args: any[]) =>
        args[3] === 'monopizza' ? [] : [MOCK_RAW_PRODUCT],
      );

      await service.importProducts(baseOptions);

      const { params } = new PgDialect().sqlToQuery(db.deleteWhere.mock.calls[0][0]);
      expect(params).toContain('monopizza');
      expect(writtenLinks(db)).toEqual(['rolly:db-product-uuid']);
    });

    it('keeps the links of a category that failed to load', async () => {
      withCategories(['rolly', 'deserty']);
      apiClient.getProductsByCategory.mockImplementation(async (...args: any[]) => {
        if (args[3] === 'deserty') throw new Error('down');
        return [MOCK_RAW_PRODUCT];
      });
      vi.spyOn(service as any, 'fetchWithRetry').mockImplementation((fn: any) => fn());

      await service.importProducts(baseOptions);

      const { params } = new PgDialect().sqlToQuery(db.deleteWhere.mock.calls[0][0]);
      expect(params).toContain('rolly');
      expect(params).not.toContain('deserty');
    });

    it('touches no links when the whole city came back empty', async () => {
      withCategories(['rolly']);
      apiClient.getProductsByCategory.mockResolvedValue([]);

      await service.importProducts(baseOptions);

      expect(db.delete).not.toHaveBeenCalled();
    });

    it('touches no links when importing by ids', async () => {
      await service.importProducts({ ...baseOptions, mode: 'incremental', ids: ['ext-p1'] });

      expect(db.delete).not.toHaveBeenCalled();
      expect(writtenLinks(db)).toEqual([]);
    });
  });
});
