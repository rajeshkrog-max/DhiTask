/**
 * Subjects and chapters (docs/PRODUCT_FLOW.md).
 *
 * In storage a chapter is a `course` row; its `subject` text groups it into
 * a subject (normalised by `canonicalSubject`). This service owns:
 * - `listSubjects`: subjects with their chapters and progress, for the
 *   Subjects screen and the planner.
 * - `createChapter` / `moveChapter`: a planned chapter with no notes yet,
 *   and moving a chapter to another subject.
 * - `trySample`: copy a ready sample chapter into the student's subjects.
 * - `getChapter`: the chapter page: files, micro-topics with their steps
 *   (learn → flashcards → test), strong and weak points, progress, and the
 *   milestone (all tests done → status "prepared" → personal notes).
 * - `openStep`: start a step from the chapter page or the calendar.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { getRepository } from "@/db";
import type { ConceptRecord, CourseRecord, QuestionRecord, TaskRecord } from "@/db/records";
import { addDays, kolkataDate } from "@/lib/dates";
import { canonicalSubject, subjectStyle } from "@/lib/subjects";
import { fail, type ServiceResult } from "@/server/http";
import { decayScore, solidPercent } from "@/server/mastery/math";
import { placeAnswer } from "@/server/pdf/questions";
import { findSample, SAMPLE_CHAPTERS, type SampleChapter } from "@/server/samples/chapters";
import { createMaterial } from "@/server/services/materials";
import { openSession, openTask } from "@/server/services/learn";
import { buildPreparedNotes } from "@/server/services/notes";
import { getStorage } from "@/storage";
import { buildTextPdf } from "@/storage/minimal-pdf";

const DAY_MS = 86_400_000;

export type StepName = "learn" | "cards" | "test";

export type ChapterCardDTO = {
  id: string;
  title: string;
  subject: string;
  status: "planned" | "active" | "prepared";
  sample: boolean;
  topicCount: number;
  fileCount: number;
  progress: number;
};

export type SubjectDTO = {
  name: string;
  color: string;
  soft: string;
  emoji: string;
  chapters: ChapterCardDTO[];
  progress: number;
};

export type TopicDTO = {
  id: string;
  title: string;
  summary: string;
  page: number | null;
  solid: number;
  state: "new" | "learning" | "weak" | "strong";
  steps: { learn: boolean; cards: boolean; test: { done: boolean; score: number | null } };
};

export type ChapterDTO = {
  id: string;
  title: string;
  subject: string;
  color: string;
  soft: string;
  status: "planned" | "active" | "prepared";
  sample: boolean;
  examDate: string;
  files: { id: string; title: string; pages: number | null }[];
  topics: TopicDTO[];
  /** True once any test or check has been answered: only then strong/weak are shown. */
  checked: boolean;
  strong: string[];
  weak: string[];
  progress: number;
  stepsDone: number;
  stepsTotal: number;
  /** The next step to do, for the one main button. */
  next: { conceptId: string; topic: string; step: StepName } | null;
  preparedAt: string | null;
  hasNotes: boolean;
};

export function sampleList() {
  return SAMPLE_CHAPTERS.map((chapter) => ({
    id: chapter.id,
    subject: chapter.subject,
    title: chapter.title,
    classLevel: chapter.classLevel,
    blurb: chapter.blurb,
    topics: chapter.topics.length,
    ...subjectStyle(chapter.subject),
  }));
}

export async function listSubjects(userId: string): Promise<ServiceResult<SubjectDTO[]>> {
  const repo = await getRepository();
  const courses = await repo.listCourses(userId);
  const groups = new Map<string, ChapterCardDTO[]>();
  for (const course of courses.sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const progress = await chapterProgress(userId, course);
    const subject = canonicalSubject(course.subject);
    const documents = await repo.listDocuments(course.id);
    const card: ChapterCardDTO = {
      id: course.id,
      title: course.title,
      subject,
      status: course.status ?? "active",
      sample: Boolean(course.sampleId),
      topicCount: progress.topics.length,
      fileCount: documents.length,
      progress: progress.percent,
    };
    groups.set(subject, [...(groups.get(subject) ?? []), card]);
  }
  const subjects = [...groups.entries()].map(([name, chapters]) => ({
    name,
    ...subjectStyle(name),
    chapters,
    progress: Math.round(chapters.reduce((sum, chapter) => sum + chapter.progress, 0) / Math.max(1, chapters.length)),
  }));
  return { ok: true, data: subjects };
}

export async function createChapter(input: { userId: string; subject: string; title: string; examDate?: string }): Promise<ServiceResult<{ id: string }>> {
  const title = input.title.trim().replace(/\s+/g, " ").slice(0, 80);
  if (title.length < 2) return fail("invalid_input", "Give the chapter a name.", 400);
  const repo = await getRepository();
  const now = new Date().toISOString();
  const id = randomUUID();
  await repo.insertCourse({
    id,
    userId: input.userId,
    title,
    examTrack: "cbse",
    subject: canonicalSubject(input.subject),
    classLevel: null,
    examDate: input.examDate ?? addDays(kolkataDate(), 30),
    status: "planned",
    sampleId: null,
    createdAt: now,
    updatedAt: now,
  });
  return { ok: true, data: { id } };
}

export async function moveChapter(userId: string, courseId: string, subject: string): Promise<ServiceResult<{ subject: string }>> {
  const repo = await getRepository();
  const course = await repo.getCourse(courseId);
  if (!course || course.userId !== userId) return fail("not_found", "That chapter is not on your account.", 404);
  const name = canonicalSubject(subject);
  await repo.updateCourse(courseId, { subject: name, updatedAt: new Date().toISOString() });
  return { ok: true, data: { subject: name } };
}

export async function renameChapter(userId: string, courseId: string, title: string): Promise<ServiceResult<{ title: string }>> {
  const repo = await getRepository();
  const course = await repo.getCourse(courseId);
  if (!course || course.userId !== userId) return fail("not_found", "That chapter is not on your account.", 404);
  const clean = title.trim().replace(/\s+/g, " ").slice(0, 80);
  if (clean.length < 2) return fail("invalid_input", "Give the chapter a name.", 400);
  await repo.updateCourse(courseId, { title: clean, updatedAt: new Date().toISOString() });
  return { ok: true, data: { title: clean } };
}

/** Copy a ready chapter into the student's subjects. Trying the same sample twice returns the first copy. */
export async function trySample(userId: string, sampleId: string): Promise<ServiceResult<{ id: string; created: boolean }>> {
  const sample = findSample(sampleId);
  if (!sample) return fail("not_found", "That sample chapter does not exist.", 404);
  const repo = await getRepository();
  const existing = (await repo.listCourses(userId)).find((course) => course.sampleId === sample.id);
  if (existing) return { ok: true, data: { id: existing.id, created: false } };
  const id = await copySample(userId, sample);
  return { ok: true, data: { id, created: true } };
}

async function copySample(userId: string, sample: SampleChapter): Promise<string> {
  const repo = await getRepository();
  const now = new Date().toISOString();
  const courseId = randomUUID();
  const documentId = randomUUID();
  const storageKey = `samples/${userId}/${documentId}.pdf`;
  await getStorage().put(storageKey, buildTextPdf(sample.pages), "application/pdf");
  await repo.insertCourse({
    id: courseId,
    userId,
    title: sample.title,
    examTrack: "cbse",
    subject: sample.subject,
    classLevel: sample.classLevel,
    examDate: addDays(kolkataDate(), 30),
    status: "active",
    sampleId: sample.id,
    createdAt: now,
    updatedAt: now,
  });
  await repo.insertDocument({
    id: documentId,
    userId,
    courseId,
    title: `${sample.title} (ready notes)`,
    source: "notes",
    storageKey,
    mimeType: "application/pdf",
    pageCount: sample.pages.length,
    status: "ready",
    error: null,
    buildReport: { builtWith: "sample", sampleId: sample.id },
    createdAt: now,
    updatedAt: now,
  });
  await repo.insertPages(sample.pages.map((text, index) => ({ id: randomUUID(), documentId, pageNumber: index + 1, text })));
  const concepts: ConceptRecord[] = sample.topics.map((topic, index) => ({
    id: randomUUID(),
    documentId,
    courseId,
    parentId: null,
    title: topic.title,
    summary: topic.summary,
    terms: topic.terms,
    misconceptions: topic.misconceptions,
    pageStart: topic.pages[0],
    pageEnd: topic.pages[1],
    sortOrder: index,
    createdAt: now,
  }));
  await repo.insertConcepts(concepts);
  const questions: QuestionRecord[] = [];
  sample.topics.forEach((topic, topicIndex) => {
    topic.questions.forEach((question, questionIndex) => {
      const notes = new Map<string, string>();
      const wrong = question.wrong.map((option) => {
        if (typeof option === "string") return option;
        notes.set(option[0], option[1]);
        return option[0];
      });
      const placed = placeAnswer(question.answer, wrong, `${sample.id}|${topicIndex}|${questionIndex}`);
      questions.push({
        id: randomUUID(),
        conceptId: concepts[topicIndex]!.id,
        materialId: null,
        pool: "both",
        format: "mcq",
        prompt: question.prompt,
        choices: placed.choices,
        answerIndex: placed.answerIndex,
        explanation: question.explanation,
        sourcePage: question.page,
        choiceNotes: placed.choices.map((choice, index) => (index === placed.answerIndex ? null : (notes.get(choice) ?? null))),
        sortOrder: topicIndex * 10 + questionIndex,
      });
    });
  });
  await repo.insertQuestions(questions);
  return courseId;
}

type Progress = { topics: TopicDTO[]; percent: number; done: number; total: number; checked: boolean };

/** Steps per micro-topic, derived from what the student actually did (sessions and graded answers). */
export async function chapterProgress(userId: string, course: CourseRecord): Promise<Progress> {
  const repo = await getRepository();
  const concepts = (await repo.listConcepts(course.id)).sort((a, b) => a.sortOrder - b.sortOrder);
  if (concepts.length === 0) return { topics: [], percent: 0, done: 0, total: 0, checked: false };
  const [events, mastery, sessions, plan] = await Promise.all([
    repo.listConceptEvents(userId, course.id),
    repo.listMastery(userId),
    repo.listSessionsForCourse(userId, concepts.map((concept) => concept.id)),
    repo.getActivePlanForCourse(course.id),
  ]);
  const tasks: TaskRecord[] = plan ? await repo.listTasks(plan.id) : [];
  const learned = new Set<string>();
  for (const session of sessions) {
    const state = await repo.getLearnState(session.id);
    if (state?.stage === "done" || session.closedAt) learned.add(session.conceptId);
  }
  for (const task of tasks) if (task.status === "done" && task.activity === "learn" && task.conceptId) learned.add(task.conceptId);
  const now = Date.now();
  const topics: TopicDTO[] = concepts.map((concept) => {
    const mine = events.filter((event) => event.conceptId === concept.id);
    const cardEvents = mine.filter((event) => event.source === "flashcard");
    const testEvents = mine.filter((event) => event.source === "quiz" && event.outcome !== "unknown");
    const cardsDone = cardEvents.length > 0 || tasks.some((task) => task.conceptId === concept.id && task.activity === "flashcards" && task.status === "done");
    const testDone = testEvents.length > 0 || tasks.some((task) => task.conceptId === concept.id && task.activity === "quiz" && task.status === "done");
    const score = testEvents.length > 0 ? Math.round((testEvents.filter((event) => event.outcome === "correct").length / testEvents.length) * 100) : null;
    const row = mastery.find((item) => item.conceptId === concept.id);
    const elapsed = row?.lastReviewedAt ? Math.max(0, (now - new Date(row.lastReviewedAt).getTime()) / DAY_MS) : 0;
    const solid = solidPercent(decayScore(row?.score ?? 0, elapsed));
    const graded = mine.filter((event) => event.outcome !== "unknown").length;
    const anyStep = learned.has(concept.id) || cardsDone || testDone;
    const state: TopicDTO["state"] =
      score !== null ? (score >= 75 ? "strong" : score < 60 ? "weak" : "learning") : graded > 0 && solid < 40 ? "weak" : anyStep ? "learning" : "new";
    return {
      id: concept.id,
      title: concept.title,
      summary: concept.summary,
      page: concept.pageStart,
      solid,
      state,
      steps: { learn: learned.has(concept.id), cards: cardsDone, test: { done: testDone, score } },
    };
  });
  const total = topics.length * 3;
  const done = topics.reduce((sum, topic) => sum + Number(topic.steps.learn) + Number(topic.steps.cards) + Number(topic.steps.test.done), 0);
  const checked = events.some((event) => event.outcome !== "unknown");
  return { topics, percent: Math.round((done / total) * 100), done, total, checked };
}

export async function getChapter(userId: string, courseId: string): Promise<ServiceResult<ChapterDTO>> {
  const repo = await getRepository();
  let course = await repo.getCourse(courseId);
  if (!course || course.userId !== userId) return fail("not_found", "That chapter is not on your account.", 404);
  const progress = await chapterProgress(userId, course);
  const documents = await repo.listDocuments(course.id);

  // Milestone: every micro-topic tested → the chapter is prepared and Dhi writes the personal notes.
  const allTested = progress.topics.length > 0 && progress.topics.every((topic) => topic.steps.test.done);
  if (allTested && course.status !== "prepared") {
    const now = new Date().toISOString();
    await repo.updateCourse(course.id, { status: "prepared", preparedAt: now, updatedAt: now });
    course = { ...course, status: "prepared", preparedAt: now };
    await buildPreparedNotes(userId, course.id).catch(() => undefined);
    course = (await repo.getCourse(course.id)) ?? course;
  }

  const subject = canonicalSubject(course.subject);
  const style = subjectStyle(subject);
  const next = nextStep(progress.topics);
  return {
    ok: true,
    data: {
      id: course.id,
      title: course.title,
      subject,
      color: style.color,
      soft: style.soft,
      status: course.status ?? (documents.length > 0 ? "active" : "planned"),
      sample: Boolean(course.sampleId),
      examDate: course.examDate,
      files: documents.map((document) => ({ id: document.id, title: document.title, pages: document.pageCount })),
      topics: progress.topics,
      checked: progress.checked,
      strong: progress.checked ? progress.topics.filter((topic) => topic.state === "strong").map((topic) => topic.title) : [],
      weak: progress.checked ? progress.topics.filter((topic) => topic.state === "weak").map((topic) => topic.title) : [],
      progress: progress.percent,
      stepsDone: progress.done,
      stepsTotal: progress.total,
      next,
      preparedAt: course.preparedAt ?? null,
      hasNotes: Boolean(course.preparedNotes),
    },
  };
}

function nextStep(topics: TopicDTO[]): ChapterDTO["next"] {
  for (const topic of topics) {
    if (!topic.steps.learn) return { conceptId: topic.id, topic: topic.title, step: "learn" };
    if (!topic.steps.cards) return { conceptId: topic.id, topic: topic.title, step: "cards" };
    if (!topic.steps.test.done) return { conceptId: topic.id, topic: topic.title, step: "test" };
  }
  return null;
}

/**
 * Open a step. If the student's plan has a matching session, open that one so
 * the calendar ticks too; otherwise open the step directly. Flashcards and
 * tests from the chapter path never cost energy: they are the chapter itself.
 */
export async function openStep(userId: string, courseId: string, conceptId: string, step: StepName): Promise<ServiceResult<{ href: string }>> {
  const repo = await getRepository();
  const course = await repo.getCourse(courseId);
  if (!course || course.userId !== userId) return fail("not_found", "That chapter is not on your account.", 404);
  const concept = await repo.getConcept(conceptId);
  if (!concept || concept.courseId !== course.id) return fail("not_found", "That topic is not in this chapter.", 404);
  const activity = step === "learn" ? "learn" : step === "cards" ? "flashcards" : "quiz";
  const plan = await repo.getActivePlanForCourse(course.id);
  if (plan) {
    const task = (await repo.listTasks(plan.id)).find((item) => item.conceptId === conceptId && item.activity === activity && item.status !== "done");
    if (task) return openTask(userId, task.id);
  }
  if (step === "learn") {
    const user = await repo.getUser(userId);
    const opened = await openSession({ userId, conceptId, language: user?.languageMode ?? "english", stage: "cards" });
    if (!opened.ok) return opened;
    return { ok: true, data: { href: `/app/courses/${course.id}/session/${opened.data.sessionId}` } };
  }
  const kind = step === "cards" ? "flashcards" : "quiz";
  const existing = (await repo.listMaterials(course.id)).find((material) => material.kind === kind && material.conceptId === conceptId);
  if (existing) return { ok: true, data: { href: `/app/artifacts/${existing.id}` } };
  const created = await createMaterial({ userId, courseId: course.id, conceptId, kind, difficulty: "medium", count: 6, note: "", proModel: false, charge: false });
  if (!created.ok) return created;
  return { ok: true, data: { href: `/app/artifacts/${created.data.id}` } };
}
