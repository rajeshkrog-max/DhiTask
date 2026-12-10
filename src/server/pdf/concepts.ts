/**
 * Deterministic concept extractor.
 *
 * Responsibility: when no model key is configured, turn page text from an
 * uploaded PDF into topics Dhi can teach. The function only sees the text
 * the parser extracted — it does not invent chapters that are not on the page.
 *
 * A heading candidate is a short line (4–80 characters) that looks like a
 * title: numbered (`1.2 Glycolysis`), Title Case, ALL CAPS, or a line that
 * ends with a colon. Body lines stick to the heading until the next one.
 * Pages with no headings become one concept each, titled from the first
 * sentence, so a notes dump still produces something to practise.
 *
 * Terms are the heading itself plus repeated capitalised phrases of two or
 * three words. The chat underlines those terms later.
 *
 * Output is capped at 8 concepts. Fewer than 1 means the PDF had no usable text.
 */

export type PageText = {
  page: number;
  text: string;
};

export type ExtractedConcept = {
  title: string;
  summary: string;
  terms: string[];
  pageStart: number;
  pageEnd: number;
};

const HEADING_MAX = 80;
const CONCEPT_CAP = 8;

function linesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0);
}

function isHeading(line: string): boolean {
  if (line.length < 4 || line.length > HEADING_MAX) return false;
  if (/[.?!]$/.test(line) && line.split(" ").length > 8) return false;
  if (/^\d+(\.\d+)*\s+\S+/.test(line)) return true;
  if (/:$/.test(line) && line.length < 60) return true;
  const letters = line.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 4 && letters === letters.toUpperCase()) return true;
  const words = line.split(" ").filter((word) => /[A-Za-z]/.test(word));
  if (words.length === 0 || words.length > 10) return false;
  const titled = words.filter((word) => /^[A-Z]/.test(word) || /^(and|of|the|in|on|for|a|an|to)$/i.test(word));
  return titled.length >= Math.ceil(words.length * 0.7) && words.some((word) => /^[A-Z]/.test(word));
}

function cleanTitle(line: string): string {
  return line.replace(/^\d+(\.\d+)*\s+/, "").replace(/:$/, "").trim();
}

function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.?!])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 40);
}

function capitalPhrases(text: string): string[] {
  const matches = text.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2}\b/g) ?? [];
  const counts = new Map<string, number>();
  for (const match of matches) counts.set(match, (counts.get(match) ?? 0) + 1);
  return [...counts.entries()]
    .filter(([, count]) => count >= 1)
    .map(([phrase]) => phrase)
    .slice(0, 6);
}

function termsFor(title: string, body: string): string[] {
  const terms = new Set<string>();
  if (title.length >= 4) terms.add(title);
  for (const phrase of capitalPhrases(`${title}. ${body}`)) terms.add(phrase);
  return [...terms].slice(0, 8);
}

export function extractConceptsFromPages(pages: PageText[]): ExtractedConcept[] {
  const usable = pages.filter((page) => page.text.trim().length > 0);
  if (usable.length === 0) return [];

  type Draft = { title: string; lines: string[]; pageStart: number; pageEnd: number };
  const drafts: Draft[] = [];
  let current: Draft | null = null;

  for (const page of usable) {
    for (const line of linesOf(page.text)) {
      if (isHeading(line)) {
        if (current && current.lines.length === 0 && current.pageStart === page.page) {
          current.title = cleanTitle(line);
          continue;
        }
        current = { title: cleanTitle(line), lines: [], pageStart: page.page, pageEnd: page.page };
        drafts.push(current);
        continue;
      }
      if (!current) {
        current = {
          title: "",
          lines: [],
          pageStart: page.page,
          pageEnd: page.page,
        };
        drafts.push(current);
      }
      current.lines.push(line);
      current.pageEnd = page.page;
      if (!current.title) {
        const first = sentences(line)[0] ?? line;
        current.title = cleanTitle(first.split(" ").slice(0, 8).join(" "));
      }
    }
  }

  const concepts: ExtractedConcept[] = [];
  for (const draft of drafts) {
    const summary = draft.lines.join(" ").replace(/\s+/g, " ").trim();
    if (summary.length < 40 && draft.title.length < 4) continue;
    const title = draft.title || `Page ${draft.pageStart}`;
    concepts.push({
      title: title.slice(0, 80),
      summary: (summary || title).slice(0, 700),
      terms: termsFor(title, summary),
      pageStart: draft.pageStart,
      pageEnd: draft.pageEnd,
    });
    if (concepts.length >= CONCEPT_CAP) break;
  }

  if (concepts.length > 0) return concepts;

  return usable.slice(0, CONCEPT_CAP).map((page) => {
    const summary = page.text.replace(/\s+/g, " ").trim().slice(0, 700);
    const title = (sentences(summary)[0] ?? `Page ${page.page}`).split(" ").slice(0, 8).join(" ");
    return {
      title,
      summary,
      terms: termsFor(title, summary),
      pageStart: page.page,
      pageEnd: page.page,
    };
  });
}
