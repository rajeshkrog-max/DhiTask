/**
 * JSON file repository.
 *
 * Responsibility: the local-dev implementation of `DhiriseRepository`.
 * With no `DATABASE_URL`, every read and write goes through `data/dhirise.json`
 * (override the directory with `DHIRISE_DATA_DIR`). The file is created from
 * `createSeedStore` on first boot, so the app runs with zero services.
 *
 * Writes are serialised in-process and saved atomically (temp file, then
 * rename). This is the right adapter for one Node process on a laptop. It
 * is not a multi-instance database — set `DATABASE_URL` for that.
 *
 * Inputs: records from `src/db/records`. Outputs: the same records, or
 * `"duplicate"` when a unique dedupe key collides.
 */
import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { DEMO_USER_ID } from "@/lib/demo-ids";
import type { DhiriseRepository, InsertResult } from "@/db/repository";
import type { StoreData } from "@/db/records";
import { createSeedStore } from "@/db/seed";

/** 3: subjects → chapters, empty first boot (docs/PRODUCT_FLOW.md). Older files are replaced. */
const FILE_VERSION = 3;

type FileShape = { version: number; store: StoreData };

function dataFile(): string {
  const dir = process.env.DHIRISE_DATA_DIR || path.join(process.cwd(), "data");
  return path.join(dir, "dhirise.json");
}

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function load(): Promise<StoreData> {
  const file = dataFile();
  try {
    const raw = await readFile(file, "utf8");
    const parsed = JSON.parse(raw) as FileShape;
    if (parsed.version !== FILE_VERSION || !parsed.store) {
      const fresh = createSeedStore(new Date());
      await persist(fresh);
      return fresh;
    }
    return parsed.store;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      const fresh = createSeedStore(new Date());
      await persist(fresh);
      return fresh;
    }
    throw error;
  }
}

async function persist(store: StoreData): Promise<void> {
  const file = dataFile();
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  const body: FileShape = { version: FILE_VERSION, store };
  await writeFile(tmp, JSON.stringify(body), "utf8");
  await rename(tmp, file);
}

function patchRow<T extends { id: string }>(rows: T[], id: string, partial: Partial<T>): void {
  const row = rows.find((item) => item.id === id);
  if (row) Object.assign(row, partial);
}

export class JsonRepository implements DhiriseRepository {
  async bootstrap(): Promise<void> {
    await enqueue(async () => {
      await load();
    });
  }

  private read<T>(fn: (store: StoreData) => T): Promise<T> {
    return enqueue(async () => fn(await load()));
  }

  private write<T>(fn: (store: StoreData) => T): Promise<T> {
    return enqueue(async () => {
      const store = await load();
      const result = fn(store);
      await persist(store);
      return result;
    });
  }

  getUser(id: string) {
    return this.read((store) => store.users.find((user) => user.id === id) ?? null);
  }

  insertUser(user: Parameters<DhiriseRepository["insertUser"]>[0]) {
    return this.write((store) => {
      store.users.push(user);
    });
  }

  updateUser(id: string, partial: Parameters<DhiriseRepository["updateUser"]>[1]) {
    return this.write((store) => {
      patchRow(store.users, id, partial);
    });
  }

  listCourses(userId: string) {
    return this.read((store) => store.courses.filter((course) => course.userId === userId));
  }

  getCourse(id: string) {
    return this.read((store) => store.courses.find((course) => course.id === id) ?? null);
  }

  insertCourse(course: Parameters<DhiriseRepository["insertCourse"]>[0]) {
    return this.write((store) => {
      store.courses.push(course);
    });
  }

  updateCourse(id: string, partial: Parameters<DhiriseRepository["updateCourse"]>[1]) {
    return this.write((store) => {
      patchRow(store.courses, id, partial);
    });
  }

  listDocuments(courseId: string) {
    return this.read((store) => store.documents.filter((document) => document.courseId === courseId));
  }

  getDocument(id: string) {
    return this.read((store) => store.documents.find((document) => document.id === id) ?? null);
  }

  insertDocument(document: Parameters<DhiriseRepository["insertDocument"]>[0]) {
    return this.write((store) => {
      store.documents.push(document);
    });
  }

  updateDocument(id: string, partial: Parameters<DhiriseRepository["updateDocument"]>[1]) {
    return this.write((store) => {
      patchRow(store.documents, id, partial);
    });
  }

  insertPages(pages: Parameters<DhiriseRepository["insertPages"]>[0]) {
    return this.write((store) => {
      store.pages.push(...pages);
    });
  }

  listPages(documentId: string) {
    return this.read((store) =>
      store.pages.filter((page) => page.documentId === documentId).sort((a, b) => a.pageNumber - b.pageNumber),
    );
  }

  getPage(documentId: string, pageNumber: number) {
    return this.read(
      (store) => store.pages.find((page) => page.documentId === documentId && page.pageNumber === pageNumber) ?? null,
    );
  }

  listConcepts(courseId: string) {
    return this.read((store) =>
      store.concepts.filter((concept) => concept.courseId === courseId).sort((a, b) => a.sortOrder - b.sortOrder),
    );
  }

  getConcept(id: string) {
    return this.read((store) => store.concepts.find((concept) => concept.id === id) ?? null);
  }

  insertConcepts(concepts: Parameters<DhiriseRepository["insertConcepts"]>[0]) {
    return this.write((store) => {
      store.concepts.push(...concepts);
    });
  }

  listQuestionsForConcepts(conceptIds: string[]) {
    const wanted = new Set(conceptIds);
    return this.read((store) =>
      store.questions
        .filter((question) => wanted.has(question.conceptId))
        .sort((a, b) => a.sortOrder - b.sortOrder),
    );
  }

  getQuestion(id: string) {
    return this.read((store) => store.questions.find((question) => question.id === id) ?? null);
  }

  insertQuestions(questions: Parameters<DhiriseRepository["insertQuestions"]>[0]) {
    return this.write((store) => {
      store.questions.push(...questions);
    });
  }

  listMastery(userId: string) {
    return this.read((store) => store.mastery.filter((row) => row.userId === userId));
  }

  getMastery(userId: string, conceptId: string) {
    return this.read(
      (store) => store.mastery.find((row) => row.userId === userId && row.conceptId === conceptId) ?? null,
    );
  }

  upsertMastery(row: Parameters<DhiriseRepository["upsertMastery"]>[0]) {
    return this.write((store) => {
      const index = store.mastery.findIndex((item) => item.userId === row.userId && item.conceptId === row.conceptId);
      if (index >= 0) store.mastery[index] = row;
      else store.mastery.push(row);
    });
  }

  insertConceptEvent(event: Parameters<DhiriseRepository["insertConceptEvent"]>[0]): Promise<InsertResult> {
    return this.write((store) => {
      if (store.conceptEvents.some((row) => row.dedupeKey === event.dedupeKey)) return "duplicate";
      store.conceptEvents.push(event);
      return "inserted";
    });
  }

  listConceptEvents(userId: string, courseId?: string) {
    return this.read((store) =>
      store.conceptEvents.filter((event) => event.userId === userId && (!courseId || event.courseId === courseId)),
    );
  }

  insertXp(event: Parameters<DhiriseRepository["insertXp"]>[0]): Promise<InsertResult> {
    return this.write((store) => {
      if (store.xpEvents.some((row) => row.dedupeKey === event.dedupeKey)) return "duplicate";
      store.xpEvents.push(event);
      return "inserted";
    });
  }

  listXp(userId: string) {
    return this.read((store) => store.xpEvents.filter((event) => event.userId === userId));
  }

  listEnergy(userId: string, usedOn: string) {
    return this.read((store) => store.energyEvents.filter((event) => event.userId === userId && event.usedOn === usedOn));
  }

  spendEnergy(event: Parameters<DhiriseRepository["spendEnergy"]>[0], limit: number) {
    // `write` runs jobs one at a time, so the count and the push cannot interleave.
    return this.write((store) => {
      const used = store.energyEvents.filter((row) => row.userId === event.userId && row.usedOn === event.usedOn).length;
      if (used >= limit) return { spent: false, used };
      store.energyEvents.push(event);
      return { spent: true, used: used + 1 };
    });
  }

  getStudentProfile(userId: string) {
    return this.read((store) => (store.studentProfiles ?? []).find((row) => row.userId === userId) ?? null);
  }

  upsertStudentProfile(profile: Parameters<DhiriseRepository["upsertStudentProfile"]>[0]) {
    return this.write((store) => {
      store.studentProfiles ??= [];
      const index = store.studentProfiles.findIndex((row) => row.userId === profile.userId);
      if (index >= 0) store.studentProfiles[index] = profile;
      else store.studentProfiles.push(profile);
    });
  }

  studentCodeTaken(code: string) {
    return this.read((store) => (store.studentProfiles ?? []).some((row) => row.studentCode === code));
  }

  insertQuestionReport(report: Parameters<DhiriseRepository["insertQuestionReport"]>[0]): Promise<InsertResult> {
    return this.write((store) => {
      store.questionReports ??= [];
      if (store.questionReports.some((row) => row.userId === report.userId && row.questionId === report.questionId)) return "duplicate";
      store.questionReports.push(report);
      return "inserted";
    });
  }

  listReportedQuestionIds(userId: string) {
    return this.read((store) => (store.questionReports ?? []).filter((row) => row.userId === userId).map((row) => row.questionId));
  }

  listAllQuestionReports() {
    return this.read((store) => [...(store.questionReports ?? [])]);
  }

  listAllDocumentReports() {
    return this.read((store) => store.documents.map((row) => ({ documentId: row.id, createdAt: row.createdAt, buildReport: row.buildReport ?? null })));
  }

  insertEnergy(event: Parameters<DhiriseRepository["insertEnergy"]>[0]): Promise<InsertResult> {
    return this.write((store) => {
      const clash = store.energyEvents.some(
        (row) => row.userId === event.userId && row.refId === event.refId && row.usedOn === event.usedOn,
      );
      if (clash) return "duplicate";
      store.energyEvents.push(event);
      return "inserted";
    });
  }

  listPlans(userId: string) {
    return this.read((store) => store.plans.filter((plan) => plan.userId === userId));
  }

  getPlan(id: string) {
    return this.read((store) => store.plans.find((plan) => plan.id === id) ?? null);
  }

  getActivePlanForCourse(courseId: string) {
    return this.read((store) => store.plans.find((plan) => plan.courseId === courseId && plan.status === "active") ?? null);
  }

  insertPlan(plan: Parameters<DhiriseRepository["insertPlan"]>[0], tasks: Parameters<DhiriseRepository["insertPlan"]>[1]) {
    return this.write((store) => {
      for (const existing of store.plans) {
        if (existing.courseId === plan.courseId && existing.status === "active") existing.status = "completed";
      }
      store.plans.push(plan);
      store.tasks.push(...tasks);
    });
  }

  listTasks(planId: string) {
    return this.read((store) => store.tasks.filter((task) => task.planId === planId).sort((a, b) => a.sortOrder - b.sortOrder));
  }

  getTask(id: string) {
    return this.read((store) => store.tasks.find((task) => task.id === id) ?? null);
  }

  updateTask(id: string, partial: Parameters<DhiriseRepository["updateTask"]>[1]) {
    return this.write((store) => {
      patchRow(store.tasks, id, partial);
    });
  }

  updatePlan(id: string, partial: Parameters<DhiriseRepository["updatePlan"]>[1]) {
    return this.write((store) => {
      patchRow(store.plans, id, partial);
    });
  }

  insertMaterial(
    material: Parameters<DhiriseRepository["insertMaterial"]>[0],
    cards: Parameters<DhiriseRepository["insertMaterial"]>[1],
    questions: Parameters<DhiriseRepository["insertMaterial"]>[2],
  ) {
    return this.write((store) => {
      store.materials.push(material);
      store.cards.push(...cards);
      store.questions.push(...questions);
    });
  }

  listMaterials(courseId: string) {
    return this.read((store) => store.materials.filter((material) => material.courseId === courseId));
  }

  getMaterial(id: string) {
    return this.read((store) => store.materials.find((material) => material.id === id) ?? null);
  }

  listCards(materialId: string) {
    return this.read((store) => store.cards.filter((card) => card.materialId === materialId));
  }

  getCard(id: string) {
    return this.read((store) => store.cards.find((card) => card.id === id) ?? null);
  }

  updateCard(id: string, partial: Parameters<DhiriseRepository["updateCard"]>[1]) {
    return this.write((store) => {
      patchRow(store.cards, id, partial);
    });
  }

  insertSession(session: Parameters<DhiriseRepository["insertSession"]>[0], learn: Parameters<DhiriseRepository["insertSession"]>[1]) {
    return this.write((store) => {
      store.sessions.push(session);
      store.learnStates.push(learn);
    });
  }

  getSession(id: string) {
    return this.read((store) => store.sessions.find((session) => session.id === id) ?? null);
  }

  updateSession(id: string, partial: Parameters<DhiriseRepository["updateSession"]>[1]) {
    return this.write((store) => {
      patchRow(store.sessions, id, partial);
    });
  }

  listSessionsForCourse(userId: string, conceptIds: string[]) {
    const wanted = new Set(conceptIds);
    return this.read((store) => store.sessions.filter((session) => session.userId === userId && wanted.has(session.conceptId)));
  }

  getLearnState(sessionId: string) {
    return this.read((store) => store.learnStates.find((state) => state.sessionId === sessionId) ?? null);
  }

  updateLearnState(sessionId: string, partial: Parameters<DhiriseRepository["updateLearnState"]>[1]) {
    return this.write((store) => {
      const row = store.learnStates.find((state) => state.sessionId === sessionId);
      if (row) Object.assign(row, partial);
    });
  }

  listMessages(sessionId: string) {
    return this.read((store) =>
      store.messages.filter((message) => message.sessionId === sessionId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    );
  }

  insertMessage(message: Parameters<DhiriseRepository["insertMessage"]>[0]) {
    return this.write((store) => {
      store.messages.push(message);
    });
  }

  countProMessages(userId: string, fromIso: string, toIso: string) {
    return this.read((store) => {
      const sessions = new Set(store.sessions.filter((session) => session.userId === userId).map((session) => session.id));
      return store.messages.filter(
        (message) => message.pro && sessions.has(message.sessionId) && message.createdAt >= fromIso && message.createdAt < toIso,
      ).length;
    });
  }

  insertPlacement(row: Parameters<DhiriseRepository["insertPlacement"]>[0]) {
    return this.write((store) => {
      store.placements.push(row);
    });
  }

  getPlacement(id: string) {
    return this.read((store) => store.placements.find((row) => row.id === id) ?? null);
  }

  updatePlacement(id: string, partial: Parameters<DhiriseRepository["updatePlacement"]>[1]) {
    return this.write((store) => {
      patchRow(store.placements, id, partial);
    });
  }

  listRivals() {
    return this.read((store) => store.rivals);
  }

  getVideoGrant(userId: string, monthKey: string) {
    return this.read((store) => store.videoGrants.find((row) => row.userId === userId && row.monthKey === monthKey) ?? null);
  }

  upsertVideoGrant(row: Parameters<DhiriseRepository["upsertVideoGrant"]>[0]) {
    return this.write((store) => {
      const index = store.videoGrants.findIndex((item) => item.userId === row.userId && item.monthKey === row.monthKey);
      if (index >= 0) store.videoGrants[index] = row;
      else store.videoGrants.push(row);
    });
  }
}

let singleton: JsonRepository | null = null;

export function getJsonRepository(): JsonRepository {
  if (!singleton) singleton = new JsonRepository();
  return singleton;
}

/** Used by tests and health checks. The demo user id is stable. */
export const JSON_DEMO_USER = DEMO_USER_ID;
