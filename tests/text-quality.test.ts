/** Garbled text layers are detected so those pages go to OCR. */
import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import { textQuality } from "@/server/pdf/text-quality";

vi.mock("server-only", () => ({}));

describe("textQuality", () => {
  it("accepts clean English and clean Hindi", () => {
    expect(textQuality("Photosynthesis happens in chloroplasts. 6CO2 + 6H2O → C6H12O6").ok).toBe(true);
    expect(textQuality("कोशिका जीवन की मूल इकाई है। सभी जीव एक या अनेक कोशिकाओं से बने होते हैं। माइटोकॉन्ड्रिया को powerhouse कहते हैं।").ok).toBe(true);
  });

  it("flags Hindi extracted with vowel signs out of order", () => {
    const garbled = "कोिशका जीवन की मूल इकाई है। कोिशका िझल्ली। सभी जीव एक या अनेक कोिशकाओं से बने होते हैं। िवभाजन";
    expect(textQuality(garbled)).toEqual({ ok: false, reason: "devanagari_order" });
  });

  it("flags unmapped font glyphs", () => {
    expect(textQuality("(cid:12)(cid:45)(cid:7) (cid:88)(cid:3) text").reason).toBe("cid_glyphs");
  });
});

describe("textQuality on the eval samples", () => {
  it("sends the Hindi sample's pages to OCR and keeps typed English pages", async () => {
    const { extractPdfPages } = await import("@/server/pdf/parse");
    const hindi = await extractPdfPages(new Uint8Array(readFileSync("eval/fixtures/hinglish-cell-notes.pdf")));
    expect(hindi.map((page) => textQuality(page.text).reason)).toEqual(["devanagari_order", "devanagari_order"]);
    for (const name of ["bio-photosynthesis-notes", "physics-laws-of-motion", "chem-chemical-reactions", "history-revolt-1857-long"]) {
      const pages = await extractPdfPages(new Uint8Array(readFileSync(`eval/fixtures/${name}.pdf`)));
      expect(pages.every((page) => textQuality(page.text).ok), name).toBe(true);
    }
  });
});
