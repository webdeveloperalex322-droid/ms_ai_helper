import { describe, it, expect, vi } from 'vitest';
import { handleNutritionImport } from '../nutrition-import.route';
import { NutritionPdfImportError } from '../../nutrition/services/nutrition-pdf-import.service';

const RN = 'rn-1';
const session = { get: (k: string) => (k === 'adminUser' ? { email: 'admin' } : undefined) };
const pdf = Buffer.from('%PDF-1.7');

const request = (over: Record<string, unknown> = {}) => ({
  session,
  headers: { 'content-type': 'application/pdf' },
  query: { date: '2024-01-17', name: 'Информация 17.01.2024.pdf' },
  body: pdf,
  ...over,
});

const serviceWith = (impl: (...args: any[]) => Promise<any>) => ({ importPdf: vi.fn(impl) });

describe('handleNutritionImport', () => {
  it('without an admin session: 401, service untouched', async () => {
    const service = serviceWith(async () => ({}));
    const reply = await handleNutritionImport(request({ session: { get: () => undefined } }), {
      service,
      rn: RN,
    });
    expect(reply.status).toBe(401);
    expect(service.importPdf).not.toHaveBeenCalled();
  });

  it('wrong content type: 415', async () => {
    const service = serviceWith(async () => ({}));
    const reply = await handleNutritionImport(
      request({ headers: { 'content-type': 'multipart/form-data; boundary=x' } }),
      { service, rn: RN },
    );
    expect(reply.status).toBe(415);
    expect(service.importPdf).not.toHaveBeenCalled();
  });

  it('passes bytes, name, date and network to the service', async () => {
    const service = serviceWith(async () => ({ imported: 248 }));
    const reply = await handleNutritionImport(request(), { service, rn: RN });
    expect(reply).toEqual({ status: 200, body: { ok: true, result: { imported: 248 } } });
    const arg = service.importPdf.mock.calls[0][0];
    expect(arg).toMatchObject({
      fileName: 'Информация 17.01.2024.pdf',
      date: '2024-01-17',
      rn: RN,
    });
    expect(Buffer.from(arg.bytes).toString()).toBe('%PDF-1.7');
  });

  it('a refused file: 400 with the reason', async () => {
    const service = serviceWith(async () => {
      throw new NutritionPdfImportError('Файл не похож на PDF');
    });
    const reply = await handleNutritionImport(request(), { service, rn: RN });
    expect(reply).toEqual({ status: 400, body: { ok: false, error: 'Файл не похож на PDF' } });
  });

  it('an import already running: 409', async () => {
    const service = serviceWith(async () => {
      throw new NutritionPdfImportError('Импорт уже идёт', 'busy');
    });
    expect((await handleNutritionImport(request(), { service, rn: RN })).status).toBe(409);
  });

  it('a database failure: 500, says the old reference stays', async () => {
    const log = vi.fn();
    const service = serviceWith(async () => {
      throw new Error('connection reset');
    });
    const reply = await handleNutritionImport(request(), { service, rn: RN }, log);
    expect(reply.status).toBe(500);
    expect(reply.body.error).toContain('действует прежний справочник');
    expect(log).toHaveBeenCalled();
  });

  it('no file name: document.pdf', async () => {
    const service = serviceWith(async () => ({}));
    await handleNutritionImport(request({ query: { date: '2024-01-17' } }), { service, rn: RN });
    expect(service.importPdf.mock.calls[0][0].fileName).toBe('document.pdf');
  });
});
