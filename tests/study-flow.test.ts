/**
 * The student journey end to end on the JSON store: a new student sees
 * nothing, tries a ready chapter, starts the 7-day plan, does the steps,
 * reaches the milestone and gets personal notes.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const dir = mkdtempSync(path.join(tmpdir(), "dhirise-flow-"));
process.env.DHIRISE_DATA_DIR = dir;
process.env.DHIRISE_STORAGE_DIR = path.join(dir, "files");
delete process.env.OPENAI_API_KEY;
delete process.env.OPENROUTER_API_KEY;
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("study flow", () => {
  it("goes from an empty workspace to prepared notes", async () => {
    const { getRepository } = await import("@/db");
    const { DEMO_USER_ID } = await import("@/lib/demo-ids");
    const chapters = await import("@/server/services/chapters");
    const roadmap = await import("@/server/services/roadmap");
    const notes = await import("@/server/services/notes");
    const { gradeQuizQuestion, createMaterial } = await import("@/server/services/materials");
    const repo = await getRepository();

    // Empty: no sample data for a new student.
    expect(await repo.listCourses(DEMO_USER_ID)).toHaveLength(0);
    const empty = await roadmap.getCalendar(DEMO_USER_ID);
    expect(empty.ok && empty.data.hasPlan).toBe(false);

    // Try a ready chapter (twice → same copy).
    const tried = await chapters.trySample(DEMO_USER_ID, "sample-physics-laws-of-motion");
    if (!tried.ok) throw new Error("try failed");
    const again = await chapters.trySample(DEMO_USER_ID, "sample-physics-laws-of-motion");
    expect(again.ok && again.data.id).toBe(tried.data.id);
    const courseId = tried.data.id;
    const subjects = await chapters.listSubjects(DEMO_USER_ID);
    expect(subjects.ok && subjects.data.map((subject) => subject.name)).toEqual(["Physics"]);

    // Questions carry the mix-up notes on the right options.
    const concepts = (await repo.listConcepts(courseId)).sort((a, b) => a.sortOrder - b.sortOrder);
    expect(concepts).toHaveLength(5);
    const questions = await repo.listQuestionsForConcepts(concepts.map((concept) => concept.id));
    expect(questions).toHaveLength(20);
    for (const question of questions) {
      expect(question.choiceNotes?.[question.answerIndex]).toBeNull();
      expect(new Set(question.choices).size).toBe(4);
    }

    // Start the 7-day plan.
    const trial = await roadmap.startTrial(DEMO_USER_ID, { courseId, studyTime: "evening", focusMinutes: 25 });
    expect(trial.ok).toBe(true);
    const calendar = await roadmap.getCalendar(DEMO_USER_ID);
    if (!calendar.ok) throw new Error("calendar failed");
    expect(calendar.data.trial?.day).toBe(1);
    expect(calendar.data.days.length).toBe(7);

    // Chapter page: nothing checked yet, so no strong/weak labels.
    const before = await chapters.getChapter(DEMO_USER_ID, courseId);
    if (!before.ok) throw new Error("chapter failed");
    expect(before.data.checked).toBe(false);
    expect(before.data.next).toMatchObject({ step: "learn", topic: concepts[0]!.title });

    // Take every test: answer the first question of each topic wrong, the rest right.
    for (const concept of concepts) {
      const quiz = await createMaterial({ userId: DEMO_USER_ID, courseId, conceptId: concept.id, kind: "quiz", difficulty: "medium", count: 4, note: "", proModel: false, charge: false });
      if (!quiz.ok) throw new Error("quiz failed");
      const mine = (await repo.listQuestionsForConcepts([concept.id])).filter((question) => question.materialId === quiz.data.id).sort((a, b) => a.sortOrder - b.sortOrder);
      expect(mine.length).toBeGreaterThan(0);
      for (const [index, question] of mine.entries()) {
        const choice = index === 0 ? (question.answerIndex + 1) % 4 : question.answerIndex;
        await gradeQuizQuestion({ userId: DEMO_USER_ID, materialId: quiz.data.id, questionId: question.id, choice });
      }
    }

    // Milestone: every topic tested → prepared, notes written from their mistakes.
    const after = await chapters.getChapter(DEMO_USER_ID, courseId);
    if (!after.ok) throw new Error("chapter failed");
    expect(after.data.checked).toBe(true);
    expect(after.data.status).toBe("prepared");
    expect(after.data.hasNotes).toBe(true);
    const read = await notes.getPreparedNotes(DEMO_USER_ID, courseId);
    if (!read.ok) throw new Error("notes failed");
    expect(read.data.notes.sections).toHaveLength(5);
    expect(read.data.notes.practice.length).toBeGreaterThanOrEqual(1);
    expect(read.data.notes.sections.some((section) => section.mixUps.length > 0)).toBe(true);
    expect(read.data.canDownload).toBe(false);

    // Calendar ticks the test sessions done from the chapter work.
    const ticked = await roadmap.getCalendar(DEMO_USER_ID);
    if (!ticked.ok) throw new Error("calendar failed");
    const tests = ticked.data.days.flatMap((day) => day.items).filter((item) => item.activity === "quiz");
    expect(tests.every((item) => item.status === "done")).toBe(true);

    // Week report exists and suggests a gentle daily amount.
    const report = await roadmap.weekReport(DEMO_USER_ID);
    expect(report.ok && report.data.suggestedFocus).toBeGreaterThanOrEqual(20);
  });

  it("plans several subjects into a roadmap and rolls missed days forward", async () => {
    const { DEMO_USER_ID } = await import("@/lib/demo-ids");
    const chapters = await import("@/server/services/chapters");
    const roadmap = await import("@/server/services/roadmap");
    const { addDays, kolkataDate } = await import("@/lib/dates");
    const chem = await chapters.trySample(DEMO_USER_ID, "sample-chemistry-reactions");
    const planned = await chapters.createChapter({ userId: DEMO_USER_ID, subject: "maths", title: "Quadratic Equations" });
    if (!chem.ok || !planned.ok) throw new Error("setup failed");
    const subjects = await chapters.listSubjects(DEMO_USER_ID);
    expect(subjects.ok && subjects.data.map((subject) => subject.name).sort()).toEqual(["Chemistry", "Maths", "Physics"]);

    const input = { mode: "exam", examDate: addDays(kolkataDate(), 21), restWeekdays: [0], chapters: [{ id: chem.data.id, weak: true }, { id: planned.data.id, weak: false }] };
    const preview = await roadmap.previewRoadmap(DEMO_USER_ID, input);
    if (!preview.ok) throw new Error("preview failed");
    expect(preview.data.blocks).toHaveLength(2);
    const saved = await roadmap.saveRoadmap(DEMO_USER_ID, input);
    expect(saved.ok).toBe(true);
    const calendar = await roadmap.getCalendar(DEMO_USER_ID);
    if (!calendar.ok) throw new Error("calendar failed");
    expect(calendar.data.roadmap?.daysLeft).toBe(21);
    expect(calendar.data.subjects.map((subject) => subject.name)).toEqual(expect.arrayContaining(["Chemistry", "Maths"]));

    // Bad input is refused politely.
    expect(await roadmap.previewRoadmap(DEMO_USER_ID, { ...input, examDate: kolkataDate() })).toMatchObject({ ok: false });
    const rolled = await roadmap.rollForward(DEMO_USER_ID);
    expect(rolled.ok).toBe(true);
  });
});
