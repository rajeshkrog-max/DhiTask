/**
 * PDF text extraction.
 *
 * Responsibility: read a PDF byte buffer into one string per page, using
 * `unpdf` (PDF.js serverless build). No native canvas, so it does not crash
 * on a stock Node install. Scanned pages with no text layer come back empty;
 * the upload service reports that instead of inventing concepts.
 *
 * Input: PDF bytes. Output: `{ page, text }[]` with 1-based page numbers.
 */
import "server-only";

import { extractText, getDocumentProxy } from "unpdf";

export async function extractPdfPages(data: Uint8Array): Promise<{ page: number; text: string }[]> {
  // unpdf transfers (detaches) the buffer it is given; parse a copy so the caller can still store the original.
  const pdf = await getDocumentProxy(data.slice());
  const result = await extractText(pdf, { mergePages: false });
  const texts = Array.isArray(result.text) ? result.text : [String(result.text ?? "")];
  return texts.map((text, index) => ({ page: index + 1, text: text ?? "" }));
}
