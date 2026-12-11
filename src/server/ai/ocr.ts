/**
 * Read pages that have no text layer: scans, phone photos saved as PDF and
 * handwritten notes.
 *
 * Responsibility: given the original PDF bytes and the page numbers whose
 * extracted text is empty or tiny, copy just those pages into small PDFs
 * (pdf-lib), send each batch to a vision-capable model as a file part, and
 * return a faithful transcription per page.
 *
 * Rules given to the model: transcribe, never summarise or correct; keep
 * Hindi/Devanagari as written; describe diagrams in one bracketed line;
 * mark unreadable words as [unclear]. Pages the model cannot read stay empty
 * rather than invented.
 *
 * Limits: OCR_PAGE_LIMIT pages per upload (cost control), OCR_BATCH pages per
 * call, two calls in flight.
 */
import "server-only";

import { PDFDocument } from "pdf-lib";

import { callJson, mapLimit } from "@/server/ai/client";

export const OCR_PAGE_LIMIT = 40;
const OCR_BATCH = 5;

/** Pages whose text layer is this short are treated as images. */
export const MIN_TEXT_CHARS = 40;

const SYSTEM = `You transcribe study material for an exam-prep app used by Indian school and college students.
You receive a PDF made of a few pages taken from a student's upload. They may be printed, scanned, photographed or handwritten, in English, Hindi or a mix.
Return JSON: {"pages":[{"index":1,"text":"..."}]} with one entry per page, in order, index starting at 1.
Rules:
- Transcribe exactly what is written. Do not summarise, explain, translate or fix the student's facts.
- Keep Hindi in Devanagari as written. Keep formulas and chemical equations readable in plain text (e.g. 6CO2 + 6H2O -> C6H12O6 + 6O2).
- Keep headings, numbered steps and bullet points on their own lines.
- For a diagram, add one line: [Diagram: short description of what it shows and its labels].
- Mark a word you cannot read as [unclear]. If a page is blank or unreadable, return an empty text for it.`;

export async function splitPages(bytes: Uint8Array, pageNumbers: number[]): Promise<Uint8Array> {
  const source = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const copied = await out.copyPages(
    source,
    pageNumbers.map((page) => page - 1),
  );
  for (const page of copied) out.addPage(page);
  return out.save();
}

function toBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64");
}

/** Transcribe the given 1-based pages. Returns only pages that produced text. */
export async function transcribePages(bytes: Uint8Array, pageNumbers: number[]): Promise<Map<number, string>> {
  const wanted = pageNumbers.slice(0, OCR_PAGE_LIMIT);
  const batches: number[][] = [];
  for (let index = 0; index < wanted.length; index += OCR_BATCH) batches.push(wanted.slice(index, index + OCR_BATCH));

  const results = await mapLimit(batches, 2, async (batch) => {
    try {
      const pdf = await splitPages(bytes, batch);
      const reply = (await callJson({
        system: SYSTEM,
        parts: [
          { type: "text", text: `Transcribe these ${batch.length} page(s).` },
          { type: "file", file: { filename: "pages.pdf", file_data: `data:application/pdf;base64,${toBase64(pdf)}` } },
        ],
        timeoutMs: 120_000,
        maxTokens: 8000,
      })) as { pages?: { index?: unknown; text?: unknown }[] };
      const found = new Map<number, string>();
      for (const entry of reply.pages ?? []) {
        const position = typeof entry.index === "number" ? entry.index : Number(entry.index);
        const page = batch[position - 1];
        if (!page || typeof entry.text !== "string") continue;
        const text = entry.text.trim();
        if (text.length > 0) found.set(page, text.slice(0, 12_000));
      }
      return found;
    } catch {
      return new Map<number, string>();
    }
  });

  const merged = new Map<number, string>();
  for (const map of results) for (const [page, text] of map) merged.set(page, text);
  return merged;
}
