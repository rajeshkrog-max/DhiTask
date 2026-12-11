/**
 * AI course builder: validation, merging, OCR and the upload pipeline,
 * with the model mocked (no network, no key needed to run).
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { PDFDocument } from "pdf-lib";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const dir = mkdtempSync(path.join(tmpdir(), "dhirise-ai-"));
process.env.DHIRISE_DATA_DIR = dir;
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const goodTopic = {
  title: "Calvin Cycle",
  summary: "The Calvin cycle happens in the stroma and uses ATP and NADPH to turn CO2 into sugar.",
  pageStart: 2,
  pageEnd: 2,
  terms: ["Rubisco", "RuBP"],
  misconceptions: ["Thinks the Calvin cycle happens in the thylakoid"],
  questions: [
    {
      format: "mcq",
      prompt: "Where does the Calvin cycle take place?",
      choices: ["Thylakoid membrane", "Stroma", "Cytoplasm", "Mitochondria"],
      answerIndex: 1,
      explanation: "The notes say the Calvin cycle happens in the stroma of the chloroplast.",
      sourcePage: 2,
      choiceNotes: ["Mixes up the site of the light reactions with the Calvin cycle", null, "Confuses photosynthesis with glycolysis", "Confuses photosynthesis with respiration"],
    },
    { format: "mcq", prompt: "Which of these is correct about Rubisco?", choices: ["A", "B", "All of the above", "D"], answerIndex: 0, explanation: "Banned choice should drop this.", sourcePage: 2 },
    { format: "mcq", prompt: "Question citing a page outside the batch?", choices: ["w", "x", "y", "z"], answerIndex: 0, explanation: "Page 9 is not in this batch.", sourcePage: 9 },
    { format: "true_false", prompt: "Light is directly needed by the Calvin cycle.", choices: ["True", "False"], answerIndex: 1, explanation: "It needs ATP and NADPH, not light directly.", sourcePage: 2 },
    { format: "mcq", prompt: "Three choices only, so invalid?", choices: ["a", "b", "c"], answerIndex: 0, explanation: "MCQ needs four.", sourcePage: 2 },
  ],
};

describe("parseBatch", () => {
  it("keeps valid questions and drops malformed ones", async () => {
    const { parseBatch } = await import("@/server/ai/course-schema");
    const [topic] = parseBatch({ topics: [goodTopic] }, { min: 1, max: 2 });
    expect(topic!.questions.map((question) => question.prompt)).toEqual([
      "Where does the Calvin cycle take place?",
      "Light is directly needed by the Calvin cycle.",
    ]);
  });

  it("keeps each wrong choice's note attached after re-placing the answer", async () => {
    const { parseBatch } = await import("@/server/ai/course-schema");
    const question = parseBatch({ topics: [goodTopic] }, { min: 1, max: 2 })[0]!.questions[0]!;
    expect(question.choices[question.answerIndex]).toBe("Stroma");
    expect(question.choiceNotes[question.answerIndex]).toBeNull();
    const thylakoid = question.choices.indexOf("Thylakoid membrane");
    expect(question.choiceNotes[thylakoid]).toContain("light reactions");
  });

  it("ignores replies without topics and topics with bad fields", async () => {
    const { parseBatch } = await import("@/server/ai/course-schema");
    expect(parseBatch(null, { min: 1, max: 3 })).toEqual([]);
    expect(parseBatch({ topics: [{ title: "x", summary: "short", pageStart: 1, pageEnd: 1 }] }, { min: 1, max: 3 })).toEqual([]);
  });
});

describe("mergeTopics", () => {
  it("merges a topic that continues into the next batch", async () => {
    const { mergeTopics, parseBatch } = await import("@/server/ai/course-schema");
    const first = parseBatch({ topics: [goodTopic] }, { min: 1, max: 2 });
    const second = parseBatch(
      { topics: [{ ...goodTopic, title: "Calvin cycle (continued)", pageStart: 3, pageEnd: 3, questions: [] }] },
      { min: 3, max: 4 },
    );
    const merged = mergeTopics([first, second]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ title: "Calvin Cycle", pageStart: 2, pageEnd: 3 });
  });
});

describe("batchPages", () => {
  it("splits long material into bounded batches without losing pages", async () => {
    const { batchPages } = await import("@/server/ai/course-builder");
    const pages = Array.from({ length: 40 }, (_, index) => ({ page: index + 1, text: "x".repeat(3000) }));
    const batches = batchPages(pages);
    expect(batches.flat().map((page) => page.page)).toEqual(pages.map((page) => page.page));
    expect(Math.max(...batches.map((batch) => batch.reduce((sum, page) => sum + page.text.length, 0)))).toBeLessThanOrEqual(16_000);
  });
});

describe("splitPages", () => {
  it("copies only the requested pages", async () => {
    const { splitPages } = await import("@/server/ai/ocr");
    const doc = await PDFDocument.create();
    for (let index = 0; index < 5; index += 1) doc.addPage();
    const out = await PDFDocument.load(await splitPages(await doc.save(), [2, 4]));
    expect(out.getPageCount()).toBe(2);
  });
});

function reply(content: unknown) {
  return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }), { status: 200 });
}

describe("upload pipeline", () => {
  beforeEach(() => {
    process.env.OPENAI_API_KEY = "test-key";
  });
  afterEach(() => {
    delete process.env.OPENAI_API_KEY;
    vi.unstubAllGlobals();
  });

  it("reads a handwritten (no text layer) page and builds an AI course with mix-ups", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        const body = String(init.body);
        if (body.includes('"type":"file"')) {
          calls.push("ocr");
          return reply({ pages: [{ index: 1, text: "Calvin Cycle\nHappens in the stroma. Uses ATP and NADPH to fix CO2 into sugar." }, { index: 2, text: "Rubisco fixes CO2 onto RuBP." }] });
        }
        if (body.includes("strict senior examiner")) {
          calls.push("review");
          const ids = [...body.matchAll(/\\"id\\":\\"(t\d+q\d+)\\"/g)].map((match) => match[1]);
          return reply({ reviews: ids.map((id) => ({ id, verdict: "keep", issues: [] })) });
        }
        calls.push("build");
        return reply({ course: { title: "Photosynthesis", subject: "Biology" }, topics: [goodTopic] });
      }),
    );
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.addPage();
    const { uploadPdf } = await import("@/server/services/upload");
    const result = await uploadPdf({ userId: "u1", fileName: "my_notes.pdf", bytes: await doc.save(), examTrack: "neet", examDate: "2099-01-01" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toMatchObject({ builtWith: "ai", ocrPages: 2, conceptCount: 1 });
    expect(calls).toEqual(["ocr", "build", "review"]);

    const { getRepository } = await import("@/db");
    const repo = await getRepository();
    const [concept] = await repo.listConcepts(result.data.courseId);
    expect(concept).toMatchObject({ title: "Calvin Cycle", misconceptions: ["Thinks the Calvin cycle happens in the thylakoid"] });
    const question = (await repo.listQuestionsForConcepts([concept!.id])).find((item) => item.prompt.startsWith("Where does"));
    const thylakoid = question!.choices.indexOf("Thylakoid membrane");

    const { mixUpFor } = await import("@/server/services/feedback");
    expect(mixUpFor(question!, thylakoid)).toContain("light reactions");
    expect(mixUpFor(question!, question!.answerIndex)).toBeNull();
  });

  it("falls back to the rule-based builder when the AI is down", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 500 })));
    const { buildTextPdf } = await import("@/storage/minimal-pdf");
    const { uploadPdf } = await import("@/server/services/upload");
    const result = await uploadPdf({
      userId: "u1",
      fileName: "typed.pdf",
      bytes: buildTextPdf(["Glycolysis\nGlycolysis happens in the cytoplasm and splits glucose into two pyruvates."]),
      examTrack: "cbse",
      examDate: "2099-01-01",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.builtWith).toBe("rules");
  });
});

describe("topic split safety net", () => {
  afterEach(() => {
    delete process.env.OPENAI_API_KEY;
    vi.unstubAllGlobals();
  });

  it("asks again when short notes come back as a single topic", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const topic = (title: string) => ({ ...goodTopic, title, pageStart: 1, pageEnd: 2, questions: goodTopic.questions.slice(0, 1).map((q) => ({ ...q, sourcePage: 1 })) });
    const bodies: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        bodies.push(String(init.body));
        return bodies.length === 1
          ? reply({ course: { title: "Photosynthesis", subject: "Biology" }, topics: [topic("Photosynthesis Overview")] })
          : reply({ course: null, topics: [topic("Overview"), topic("Light Reactions"), topic("Calvin Cycle")] });
      }),
    );
    const { buildCourseWithAi } = await import("@/server/ai/course-builder");
    const pages = [{ page: 1, text: "a".repeat(1350) }, { page: 2, text: "b".repeat(1350) }];
    const built = await buildCourseWithAi(pages, "neet");
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toContain("at least 3 topics");
    expect(built?.topics.map((item) => item.title)).toEqual(["Overview", "Light Reactions", "Calvin Cycle"]);
    expect(built?.title).toBe("Photosynthesis");
  });
});
