/**
 * Is a page's extracted text usable, or should the page be read as an image?
 *
 * PDFs often carry a text layer that looks fine on screen but extracts as
 * garbage. Common cases students will upload:
 * - Hindi/Devanagari PDFs where vowel signs come out in visual order
 *   ("कोिशका" instead of "कोशिका"): a sign like ि follows another vowel sign
 *   or starts a word, which never happens in correct Unicode.
 * - Fonts without a Unicode map: "(cid:123)" tokens or replacement chars.
 * - Mostly symbols / private-use glyphs.
 *
 * Such pages are sent to OCR (server/ai/ocr.ts) like scans, so Dhi quotes
 * the page correctly. Pure function, no AI.
 */

const DEVANAGARI = /[ऀ-ॿ]/g;
// A dependent vowel sign directly after another vowel sign, or at the start of a word.
const MISPLACED_SIGN = /[ा-ौॢॣ][ा-ौ]|(^|[\s(])[ा-ौ]/gm;
const CID = /\(cid:\d+\)/g;
const JUNK = /[�-]/g;

export type TextQuality = { ok: boolean; reason: "ok" | "devanagari_order" | "cid_glyphs" | "junk_glyphs" };

export function textQuality(text: string): TextQuality {
  const length = text.replace(/\s+/g, "").length;
  if (length === 0) return { ok: true, reason: "ok" };

  const cid = text.match(CID)?.length ?? 0;
  if (cid >= 5) return { ok: false, reason: "cid_glyphs" };

  const junk = text.match(JUNK)?.length ?? 0;
  if (junk / length > 0.05) return { ok: false, reason: "junk_glyphs" };

  const devanagari = text.match(DEVANAGARI)?.length ?? 0;
  if (devanagari >= 20) {
    const misplaced = text.match(MISPLACED_SIGN)?.length ?? 0;
    if (misplaced >= 3 && misplaced / devanagari > 0.01) return { ok: false, reason: "devanagari_order" };
  }
  return { ok: true, reason: "ok" };
}
