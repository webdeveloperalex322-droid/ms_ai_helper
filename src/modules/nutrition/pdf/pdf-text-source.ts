/**
 * Positioned text items of a PDF, via pdfjs-dist (devDependency, spec 024 R1).
 *
 * pdfjs ships as ESM (.mjs) and the project compiles to CommonJS, where tsc
 * would turn `await import()` into `require()`. The import is therefore kept
 * native through `new Function`, and loaded only when a PDF is actually read:
 * the prod image has no devDependencies and never calls this.
 */

export interface PdfTextItem {
  page: number;
  str: string;
  x: number;
  y: number;
}

type PdfJs = {
  getDocument(src: { data: Uint8Array; verbosity?: number }): {
    promise: Promise<{
      numPages: number;
      getPage(n: number): Promise<{
        getTextContent(): Promise<{ items: Array<{ str?: string; transform?: number[] }> }>;
      }>;
      destroy(): Promise<void>;
    }>;
  };
};

const nativeImport = new Function('specifier', 'return import(specifier)') as (
  specifier: string,
) => Promise<PdfJs>;

export async function loadPdfTextItems(bytes: Uint8Array): Promise<PdfTextItem[]> {
  let pdfjs: PdfJs;
  try {
    pdfjs = await nativeImport('pdfjs-dist/legacy/build/pdf.mjs');
  } catch (err) {
    throw new Error(
      `pdfjs-dist is not installed (it is a devDependency, run pnpm install): ${(err as Error).message}`,
    );
  }

  // pdfjs takes ownership of the buffer; give it a copy.
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const out: PdfTextItem[] = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      for (const it of content.items) {
        const str = (it.str ?? '').replace(/\s+/g, ' ').trim();
        if (!str || !it.transform) continue;
        out.push({ page: n, str, x: round(it.transform[4]), y: round(it.transform[5]) });
      }
    }
  } finally {
    await doc.destroy();
  }
  return out;
}

const round = (v: number) => Math.round(v * 10) / 10;
