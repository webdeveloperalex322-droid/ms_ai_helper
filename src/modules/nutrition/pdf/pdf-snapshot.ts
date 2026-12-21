import { createHash } from 'crypto';
import { NUTRITION_SNAPSHOT_VERSION, type NutritionSnapshot } from '../snapshot';
import { loadPdfTextItems } from './pdf-text-source';
import { parseNutritionTable } from './nutrition-table-parser';

export interface PdfSnapshotResult {
  snapshot: NutritionSnapshot;
  pages: number;
  /** Section name → number of items, in document order. */
  sections: Record<string, number>;
}

export const fileHash = (bytes: Uint8Array) =>
  `sha256:${createHash('sha256').update(bytes).digest('hex')}`;

/**
 * PDF bytes → nutrition snapshot. Shared by `pnpm nutrition:extract` and the
 * admin import (spec 025), so both read the document the same way.
 */
export async function buildSnapshotFromPdf(
  bytes: Uint8Array,
  meta: { title: string; date: string; sourceUrl: string },
): Promise<PdfSnapshotResult> {
  const hash = fileHash(bytes);
  // pdfjs takes ownership of the buffer it is given: hash first, then parse a copy.
  const table = parseNutritionTable(await loadPdfTextItems(new Uint8Array(bytes)));
  return {
    snapshot: {
      version: NUTRITION_SNAPSHOT_VERSION,
      title: meta.title,
      source_url: meta.sourceUrl,
      document_date: meta.date,
      file_hash: hash,
      extracted_at: new Date().toISOString(),
      items: table.items,
      skipped: table.skipped,
      suspicious: table.suspicious,
    },
    pages: table.pages,
    sections: table.sections,
  };
}
