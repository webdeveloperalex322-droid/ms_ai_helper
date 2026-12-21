import {
  MAX_PDF_BYTES,
  NutritionPdfImportError,
  type NutritionPdfImportService,
} from '../nutrition/services/nutrition-pdf-import.service';

/**
 * POST /admin/api/nutrition/import — the admin upload of the nutrition PDF
 * (spec 025, contracts/admin-nutrition-import.md). The body is the raw file:
 * AdminJS actions get files through multipart with a 1 MB limit, and the
 * document is 1.7 MB.
 */
export const NUTRITION_IMPORT_PATH = '/api/nutrition/import';

export interface NutritionImportRequest {
  session?: { get?: (key: string) => unknown } | null;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, unknown> | null;
  body?: unknown;
}

export interface RouteReply {
  status: number;
  body: { ok: boolean; error?: string; result?: unknown };
}

const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** Request → reply, without Fastify: the part worth testing. */
export async function handleNutritionImport(
  request: NutritionImportRequest,
  deps: { service: Pick<NutritionPdfImportService, 'importPdf'>; rn: string },
  log: (message: string) => void = () => undefined,
): Promise<RouteReply> {
  if (!request.session?.get?.('adminUser')) {
    return { status: 401, body: { ok: false, error: 'Нужно войти в админку' } };
  }
  const contentType = text(request.headers['content-type']).split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/pdf' || !Buffer.isBuffer(request.body)) {
    return { status: 415, body: { ok: false, error: 'Нужен файл PDF' } };
  }

  const query = request.query ?? {};
  // The name travels in the query: the raw body has no room for it.
  const fileName = text(query.name).slice(0, 255) || 'document.pdf';
  try {
    const result = await deps.service.importPdf({
      bytes: new Uint8Array(request.body),
      fileName,
      date: text(query.date),
      rn: deps.rn,
    });
    return { status: 200, body: { ok: true, result } };
  } catch (err) {
    if (err instanceof NutritionPdfImportError) {
      return { status: err.code === 'busy' ? 409 : 400, body: { ok: false, error: err.message } };
    }
    const message = err instanceof Error ? err.message : String(err);
    log(`Nutrition import failed: ${message}`);
    return {
      status: 500,
      body: { ok: false, error: `Ошибка записи, действует прежний справочник: ${message}` },
    };
  }
}

/** Registers the PDF body parser and the route on the root Fastify instance. */
export function registerNutritionImportRoute(
  fastify: any,
  rootPath: string,
  deps: { service: NutritionPdfImportService; rn: string },
  log: (message: string) => void,
): void {
  fastify.addContentTypeParser(
    'application/pdf',
    { parseAs: 'buffer', bodyLimit: MAX_PDF_BYTES },
    (_req: unknown, body: Buffer, done: (err: Error | null, body?: Buffer) => void) =>
      done(null, body),
  );
  fastify.post(
    `${rootPath}${NUTRITION_IMPORT_PATH}`,
    { bodyLimit: MAX_PDF_BYTES },
    async (request: NutritionImportRequest, reply: any) => {
      const { status, body } = await handleNutritionImport(request, deps, log);
      return reply.code(status).send(body);
    },
  );
}
