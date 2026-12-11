/**
 * Regression: unpdf detaches the buffer it parses. The upload service stores
 * the same bytes afterwards, so parsing must leave the caller's copy intact.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("extractPdfPages", () => {
  it("reads pages and leaves the input bytes usable", async () => {
    const { buildTextPdf } = await import("@/storage/minimal-pdf");
    const { extractPdfPages } = await import("@/server/pdf/parse");
    const bytes = buildTextPdf(["The Calvin cycle occurs in the stroma.", "RuBisCO fixes carbon dioxide."]);
    const size = bytes.byteLength;

    const pages = await extractPdfPages(bytes);

    expect(pages).toHaveLength(2);
    expect(pages[0].text).toContain("Calvin cycle");
    expect(bytes.byteLength).toBe(size);
    expect(() => new Uint8Array(bytes)).not.toThrow();
  });
});
