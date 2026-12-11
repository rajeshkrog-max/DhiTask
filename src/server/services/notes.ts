/**
 * Prepared chapter notes (docs/PRODUCT_FLOW.md §7).
 *
 * When a chapter's milestone is reached, Dhi turns the student's raw notes and
 * their progress into one clean, personal set of notes:
 * - each micro-topic in plain words, key points, key terms with meanings;
 * - the student's own mix-ups (questions they got wrong) with the fix;
 * - a memory hook; a one-page revision sheet; a short practice set.
 *
 * With an AI key the wording is written by the model (one call per chapter,
 * validated with zod). Without one, or if the call fails, the notes are
 * assembled from the chapter data, so a student always gets notes.
 *
 * Notes are read inside the app. Downloading a PDF is a paid feature
 * (Pro or a one-time unlock) and is not built in this service.
 */
import "server-only";

import { z } from "zod";

import { getRepository } from "@/db";
import type { ConceptRecord, PreparedNotes, PreparedNotesSection, QuestionRecord } from "@/db/records";
import { formatChem } from "@/lib/chem";
import { canonicalSubject, subjectStyle } from "@/lib/subjects";
import { aiConfigured, callJson } from "@/server/ai/client";
import { fail, type ServiceResult } from "@/server/http";
import { profileForPrompt } from "@/server/services/profile";

const aiSchema = z.object({
  intro: z.string().min(10).max(600),
  sections: z
    .array(
      z.object({
        title: z.string().min(2).max(120),
        simple: z.string().min(10).max(900),
        keyPoints: z.array(z.string().min(3).max(240)).min(1).max(7),
        terms: z.array(z.object({ term: z.string().min(1).max(60), meaning: z.string().min(3).max(240) })).max(8),
        memoryHook: z.string().max(240).nullable().optional(),
        fixes: z.array(z.object({ wrong: z.string().min(3).max(240), fix: z.string().min(3).max(300) })).max(5).optional(),
      }),
    )
    .min(1),
  revision: z.array(z.string().min(3).max(240)).min(3).max(14),
});

type Wrong = { question: QuestionRecord; concept: ConceptRecord };

export async function buildPreparedNotes(userId: string, courseId: string): Promise<ServiceResult<PreparedNotes>> {
  const repo = await getRepository();
  const course = await repo.getCourse(courseId);
  if (!course || course.userId !== userId) return fail("not_found", "That chapter is not on your account.", 404);
  const concepts = (await repo.listConcepts(course.id)).sort((a, b) => a.sortOrder - b.sortOrder);
  if (concepts.length === 0) return fail("invalid_input", "Upload notes for this chapter first.", 400);
  const questions = await repo.listQuestionsForConcepts(concepts.map((concept) => concept.id));
  const events = await repo.listConceptEvents(userId, course.id);
  const wrongIds = new Set(events.filter((event) => event.outcome === "incorrect").map((event) => event.itemId));
  const rightIds = new Set(events.filter((event) => event.outcome === "correct").map((event) => event.itemId));
  // A question counts as a mix-up if the student got it wrong and never right afterwards… or ever wrong: both are worth revising.
  const wrong: Wrong[] = questions
    .filter((question) => wrongIds.has(question.id))
    .map((question) => ({ question, concept: concepts.find((concept) => concept.id === question.conceptId)! }))
    .filter((row) => row.concept);
  const pages: { page: number; text: string }[] = [];
  for (const document of await repo.listDocuments(course.id)) {
    for (const page of await repo.listPages(document.id)) pages.push({ page: page.pageNumber, text: page.text });
  }

  const base = fromData(concepts, wrong, rightIds);
  let notes = base;
  if (aiConfigured()) {
    const profile = profileForPrompt(await repo.getStudentProfile(userId));
    const written = await writeWithAi(course.title, concepts, wrong, pages, profile).catch(() => null);
    if (written) notes = merge(base, written);
  }
  await repo.updateCourse(course.id, { preparedNotes: notes, updatedAt: new Date().toISOString() });
  return { ok: true, data: notes };
}

export type NotesDTO = {
  chapterId: string;
  title: string;
  subject: string;
  color: string;
  soft: string;
  preparedAt: string | null;
  notes: PreparedNotes;
  canDownload: boolean;
};

export async function getPreparedNotes(userId: string, courseId: string): Promise<ServiceResult<NotesDTO>> {
  const repo = await getRepository();
  const course = await repo.getCourse(courseId);
  if (!course || course.userId !== userId) return fail("not_found", "That chapter is not on your account.", 404);
  if (course.status !== "prepared") return fail("invalid_input", "Finish every topic in this chapter to unlock your notes.", 400);
  let notes = course.preparedNotes ?? null;
  if (!notes) {
    const built = await buildPreparedNotes(userId, course.id);
    if (!built.ok) return built;
    notes = built.data;
  }
  const user = await repo.getUser(userId);
  const subject = canonicalSubject(course.subject);
  return {
    ok: true,
    data: {
      chapterId: course.id,
      title: course.title,
      subject,
      ...subjectStyle(subject),
      preparedAt: course.preparedAt ?? null,
      notes,
      canDownload: user?.tier !== "free",
    },
  };
}

export async function listPreparedChapters(userId: string) {
  const repo = await getRepository();
  const courses = (await repo.listCourses(userId)).filter((course) => course.status === "prepared");
  return {
    ok: true as const,
    data: courses
      .sort((a, b) => (b.preparedAt ?? "").localeCompare(a.preparedAt ?? ""))
      .map((course) => {
        const subject = canonicalSubject(course.subject);
        return {
          id: course.id,
          title: course.title,
          subject,
          ...subjectStyle(subject),
          preparedAt: course.preparedAt ?? null,
          sections: course.preparedNotes?.sections.length ?? 0,
        };
      }),
  };
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.?!])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 12);
}

function fromData(concepts: ConceptRecord[], wrong: Wrong[], rightIds: Set<string>): PreparedNotes {
  const sections: PreparedNotesSection[] = concepts.map((concept) => {
    const parts = sentences(concept.summary);
    const mine = wrong.filter((row) => row.concept.id === concept.id);
    const mixUps = mine.slice(0, 4).map((row) => ({
      wrong: `${row.question.prompt}${rightIds.has(row.question.id) ? " (you fixed this later)" : ""}`,
      fix: row.question.explanation.replace(/^Correct:\s*/i, ""),
    }));
    if (mixUps.length === 0 && concept.misconceptions?.[0]) {
      mixUps.push({ wrong: `Watch out: ${concept.misconceptions[0].replace(/\.$/, "")}.`, fix: parts[0] ?? concept.summary });
    }
    return {
      conceptId: concept.id,
      title: concept.title,
      simple: parts.slice(0, 2).join(" ") || concept.summary,
      keyPoints: parts.length > 1 ? parts : [concept.summary],
      terms: concept.terms.slice(0, 6).map((term) => ({ term, meaning: meaningFor(term, concept.summary) })),
      mixUps,
      memoryHook: null,
      page: concept.pageStart,
    };
  });
  const practice = wrong.slice(0, 8).map((row) => ({
    prompt: row.question.prompt,
    answer: row.question.choices[row.question.answerIndex] ?? "",
    explanation: row.question.explanation.replace(/^Correct:\s*/i, ""),
  }));
  return {
    version: 1,
    builtWith: "rules",
    intro: "Your chapter, cleaned up: every topic in simple words, the mistakes you made and how to fix them, and a one-page sheet for the night before.",
    sections,
    revision: concepts.map((concept) => sentences(concept.summary)[0] ?? concept.summary).slice(0, 12),
    practice,
    createdAt: new Date().toISOString(),
  };
}

function meaningFor(term: string, summary: string): string {
  const hit = sentences(summary).find((sentence) => sentence.toLowerCase().includes(term.toLowerCase()));
  return hit ?? summary.split(/(?<=[.?!])\s+/)[0] ?? "";
}

async function writeWithAi(
  title: string,
  concepts: ConceptRecord[],
  wrong: Wrong[],
  pages: { page: number; text: string }[],
  student: string | null,
): Promise<z.infer<typeof aiSchema> | null> {
  const system = [
    "You are Dhi, a warm tutor for Indian school students. Write a student's personal revision notes for one chapter.",
    "Use ONLY facts from the source pages and topics given. Never invent facts.",
    "Write for a student who finds studying hard: short sentences, simple words first, then the exact exam term.",
    "For each topic in the given order: `simple` (2-4 sentences, like explaining to a friend, with one everyday Indian example where natural),",
    "`keyPoints` (3-6 exam-ready bullet lines), `terms` (term + one-line meaning), `memoryHook` (one short, catchy way to remember; null if none fits),",
    "`fixes` (for this student's wrong answers on that topic: what they confused and the correct idea, kindly worded).",
    "`intro`: two warm sentences to the student about this chapter. `revision`: 6-12 one-line facts for the night before the exam.",
    "Write chemical formulas with subscripts (CO₂, H₂O). Reply with JSON: { intro, sections: [...], revision }.",
    student ? `About the student: ${student}` : "",
  ].join("\n");
  const payload = {
    chapter: title,
    topics: concepts.map((concept) => ({ title: concept.title, summary: concept.summary, terms: concept.terms, commonMistakes: concept.misconceptions ?? [] })),
    studentWrongAnswers: wrong.slice(0, 12).map((row) => ({
      topic: row.concept.title,
      question: row.question.prompt,
      correctAnswer: row.question.choices[row.question.answerIndex],
      explanation: row.question.explanation,
    })),
    sourcePages: pages.slice(0, 12).map((page) => ({ page: page.page, text: page.text.slice(0, 2400) })),
  };
  const raw = await callJson({ system, parts: [{ type: "text", text: JSON.stringify(payload) }], maxTokens: 5000, timeoutMs: 90_000 });
  const parsed = aiSchema.safeParse(raw);
  if (!parsed.success || parsed.data.sections.length !== concepts.length) return null;
  return parsed.data;
}

function merge(base: PreparedNotes, written: z.infer<typeof aiSchema>): PreparedNotes {
  return {
    ...base,
    builtWith: "ai",
    intro: formatChem(written.intro),
    revision: written.revision.map(formatChem),
    sections: base.sections.map((section, index) => {
      const ai = written.sections[index];
      if (!ai) return section;
      const fixes = (ai.fixes ?? []).map((fix) => ({ wrong: formatChem(fix.wrong), fix: formatChem(fix.fix) }));
      return {
        ...section,
        simple: formatChem(ai.simple),
        keyPoints: ai.keyPoints.map(formatChem),
        terms: ai.terms.length > 0 ? ai.terms.map((term) => ({ term: formatChem(term.term), meaning: formatChem(term.meaning) })) : section.terms,
        memoryHook: ai.memoryHook ? formatChem(ai.memoryHook) : null,
        mixUps: fixes.length > 0 ? fixes : section.mixUps,
      };
    }),
  };
}
