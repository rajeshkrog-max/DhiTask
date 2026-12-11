/**
 * Tiny text PDF writer.
 *
 * Responsibility: turn the seeded page strings into a real PDF the source
 * viewer and the download route can serve, without a native canvas or a
 * PDF library. Uploaded files are stored as the original bytes; this helper
 * is only for the demo document and for tests.
 *
 * Output is a PDF 1.4 with one Helvetica page per string. Lines wrap near
 * 90 characters. Parentheses and backslashes are escaped.
 */

function escapePdf(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function wrap(text: string): string[] {
  const lines: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const words = raw.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (next.length > 90) {
        if (current) lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
  }
  return lines.slice(0, 40);
}

export function buildTextPdf(pages: string[]): Uint8Array {
  const pageBodies = (pages.length > 0 ? pages : [" "]).map((page) => {
    const lines = wrap(page);
    const commands = ["BT", "/F1 12 Tf", "50 760 Td", "14 TL"];
    lines.forEach((line, index) => {
      if (index === 0) commands.push(`(${escapePdf(line)}) Tj`);
      else commands.push(`T* (${escapePdf(line)}) Tj`);
    });
    commands.push("ET");
    return commands.join("\n");
  });

  const objects: string[] = [];
  const pageIds: number[] = [];
  let nextId = 3;
  const contentIds: number[] = [];

  pageBodies.forEach(() => {
    pageIds.push(nextId);
    contentIds.push(nextId + 1);
    nextId += 2;
  });
  const fontId = nextId;

  objects.push("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj");
  objects.push(`2 0 obj << /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >> endobj`);
  pageBodies.forEach((body, index) => {
    const pageId = pageIds[index];
    const contentId = contentIds[index];
    objects.push(
      `${pageId} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >> endobj`,
    );
    objects.push(`${contentId} 0 obj << /Length ${body.length} >> stream\n${body}\nendstream endobj`);
  });
  objects.push(`${fontId} 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj`);

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const object of objects) {
    offsets.push(pdf.length);
    pdf += `${object}\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let index = 1; index < offsets.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}
