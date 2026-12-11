/**
 * Postgres + pgvector repository.
 *
 * Responsibility: the production implementation of `DhiriseRepository`.
 * Constructed only when `DATABASE_URL` is set. Table shapes live in
 * `src/db/schema` (including the `vector(1536)` column on concepts, which
 * this adapter leaves null until an embedding job fills it).
 *
 * The first boot inserts the same Biology seed as the JSON adapter, inside
 * one transaction. Later calls find `usr_rajesh_demo` and leave the rows.
 * Enable `CREATE EXTENSION vector` before migrating — Drizzle does not.
 */
import "server-only";

import { and, count, eq, gte, inArray, lt, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { DEMO_USER_ID } from "@/lib/demo-ids";
import type * as schema from "@/db/schema";
import {
  conceptEvents,
  concepts,
  courses,
  dhiMessages,
  dhiSessions,
  documentPages,
  documents,
  energyEvents,
  flashcards,
  leagueRivals,
  learnStates,
  mastery,
  materials,
  placementAttempts,
  questionReports,
  studentProfiles,
  questions,
  studyPlans,
  studyTasks,
  users,
  videoGrants,
  xpEvents,
} from "@/db/schema";
import type { DhiriseRepository, InsertResult } from "@/db/repository";
import type {
  CardRecord,
  ConceptEventRecord,
  ConceptRecord,
  CourseRecord,
  DocumentRecord,
  EnergyEventRecord,
  LearnStateRecord,
  MasteryRecord,
  MaterialRecord,
  MessageRecord,
  PageRecord,
  PlacementAttemptRecord,
  PlanRecord,
  QuestionRecord,
  QuestionReportRecord,
  StudentProfileRecord,
  RivalRecord,
  SessionRecord,
  TaskRecord,
  UserRecord,
  VideoGrantRecord,
  XpEventRecord,
} from "@/db/records";
import { createSeedStore } from "@/db/seed";

type Database = NodePgDatabase<typeof schema>;

function iso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function day(value: string | Date): string {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
}

function at(isoStamp: string): Date {
  return new Date(isoStamp);
}

export class DrizzleRepository implements DhiriseRepository {
  constructor(private readonly db: Database) {}

  async bootstrap(): Promise<void> {
    const existing = await this.db.select({ id: users.id }).from(users).where(eq(users.id, DEMO_USER_ID)).limit(1);
    if (existing.length > 0) return;
    const seed = createSeedStore(new Date());
    await this.db.transaction(async (tx) => {
      for (const user of seed.users) await tx.insert(users).values(userValues(user));
      for (const course of seed.courses) await tx.insert(courses).values(courseValues(course));
      for (const document of seed.documents) await tx.insert(documents).values(documentValues(document));
      if (seed.pages.length) await tx.insert(documentPages).values(seed.pages);
      if (seed.concepts.length) await tx.insert(concepts).values(seed.concepts.map(conceptValues));
      if (seed.questions.length) await tx.insert(questions).values(seed.questions.map(questionValues));
      if (seed.mastery.length) await tx.insert(mastery).values(seed.mastery.map(masteryValues));
      if (seed.xpEvents.length) await tx.insert(xpEvents).values(seed.xpEvents.map(xpValues));
      if (seed.materials.length) await tx.insert(materials).values(seed.materials.map(materialValues));
      if (seed.cards.length) await tx.insert(flashcards).values(seed.cards.map(cardValues));
      if (seed.rivals.length) await tx.insert(leagueRivals).values(seed.rivals);
    });
  }

  async getUser(id: string): Promise<UserRecord | null> {
    const [row] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ? userRecord(row) : null;
  }

  async insertUser(user: UserRecord): Promise<void> {
    await this.db.insert(users).values(userValues(user));
  }

  async updateUser(id: string, patch: Partial<UserRecord>): Promise<void> {
    await this.db.update(users).set(userPatch(patch)).where(eq(users.id, id));
  }

  async listCourses(userId: string): Promise<CourseRecord[]> {
    const rows = await this.db.select().from(courses).where(eq(courses.userId, userId));
    return rows.map(courseRecord);
  }

  async getCourse(id: string): Promise<CourseRecord | null> {
    const [row] = await this.db.select().from(courses).where(eq(courses.id, id)).limit(1);
    return row ? courseRecord(row) : null;
  }

  async insertCourse(course: CourseRecord): Promise<void> {
    await this.db.insert(courses).values(courseValues(course));
  }

  async updateCourse(id: string, patch: Partial<CourseRecord>): Promise<void> {
    await this.db
      .update(courses)
      .set({
        ...patch,
        preparedAt: patch.preparedAt === undefined ? undefined : patch.preparedAt ? at(patch.preparedAt) : null,
        createdAt: patch.createdAt ? at(patch.createdAt) : undefined,
        updatedAt: patch.updatedAt ? at(patch.updatedAt) : undefined,
      })
      .where(eq(courses.id, id));
  }

  async listDocuments(courseId: string): Promise<DocumentRecord[]> {
    const rows = await this.db.select().from(documents).where(eq(documents.courseId, courseId));
    return rows.map(documentRecord);
  }

  async getDocument(id: string): Promise<DocumentRecord | null> {
    const [row] = await this.db.select().from(documents).where(eq(documents.id, id)).limit(1);
    return row ? documentRecord(row) : null;
  }

  async insertDocument(document: DocumentRecord): Promise<void> {
    await this.db.insert(documents).values(documentValues(document));
  }

  async updateDocument(id: string, patch: Partial<DocumentRecord>): Promise<void> {
    await this.db.update(documents).set(documentPatch(patch)).where(eq(documents.id, id));
  }

  async insertPages(pages: PageRecord[]): Promise<void> {
    if (pages.length === 0) return;
    await this.db.insert(documentPages).values(pages);
  }

  async listPages(documentId: string): Promise<PageRecord[]> {
    return this.db.select().from(documentPages).where(eq(documentPages.documentId, documentId));
  }

  async getPage(documentId: string, pageNumber: number): Promise<PageRecord | null> {
    const [row] = await this.db
      .select()
      .from(documentPages)
      .where(and(eq(documentPages.documentId, documentId), eq(documentPages.pageNumber, pageNumber)))
      .limit(1);
    return row ?? null;
  }

  async listConcepts(courseId: string): Promise<ConceptRecord[]> {
    const rows = await this.db.select().from(concepts).where(eq(concepts.courseId, courseId));
    return rows.map(conceptRecord).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async getConcept(id: string): Promise<ConceptRecord | null> {
    const [row] = await this.db.select().from(concepts).where(eq(concepts.id, id)).limit(1);
    return row ? conceptRecord(row) : null;
  }

  async insertConcepts(rows: ConceptRecord[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(concepts).values(rows.map(conceptValues));
  }

  async listQuestionsForConcepts(conceptIds: string[]): Promise<QuestionRecord[]> {
    if (conceptIds.length === 0) return [];
    const rows = await this.db.select().from(questions).where(inArray(questions.conceptId, conceptIds));
    return rows.map(questionRecord);
  }

  async getQuestion(id: string): Promise<QuestionRecord | null> {
    const [row] = await this.db.select().from(questions).where(eq(questions.id, id)).limit(1);
    return row ? questionRecord(row) : null;
  }

  async insertQuestions(rows: QuestionRecord[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(questions).values(rows.map(questionValues));
  }

  async listMastery(userId: string): Promise<MasteryRecord[]> {
    const rows = await this.db.select().from(mastery).where(eq(mastery.userId, userId));
    return rows.map(masteryRecord);
  }

  async getMastery(userId: string, conceptId: string): Promise<MasteryRecord | null> {
    const [row] = await this.db
      .select()
      .from(mastery)
      .where(and(eq(mastery.userId, userId), eq(mastery.conceptId, conceptId)))
      .limit(1);
    return row ? masteryRecord(row) : null;
  }

  async upsertMastery(row: MasteryRecord): Promise<void> {
    await this.db
      .insert(mastery)
      .values(masteryValues(row))
      .onConflictDoUpdate({
        target: [mastery.userId, mastery.conceptId],
        set: {
          score: row.score,
          decayedScore: row.decayedScore,
          reviewCount: row.reviewCount,
          lastReviewedAt: row.lastReviewedAt ? at(row.lastReviewedAt) : null,
          updatedAt: at(row.updatedAt),
        },
      });
  }

  async insertConceptEvent(event: ConceptEventRecord): Promise<InsertResult> {
    const inserted = await this.db.insert(conceptEvents).values(eventValues(event)).onConflictDoNothing().returning({ id: conceptEvents.id });
    return inserted.length > 0 ? "inserted" : "duplicate";
  }

  async listConceptEvents(userId: string, courseId?: string): Promise<ConceptEventRecord[]> {
    const rows = await this.db
      .select()
      .from(conceptEvents)
      .where(courseId ? and(eq(conceptEvents.userId, userId), eq(conceptEvents.courseId, courseId)) : eq(conceptEvents.userId, userId));
    return rows.map(eventRecord);
  }

  async insertXp(event: XpEventRecord): Promise<InsertResult> {
    const inserted = await this.db.insert(xpEvents).values(xpValues(event)).onConflictDoNothing().returning({ id: xpEvents.id });
    return inserted.length > 0 ? "inserted" : "duplicate";
  }

  async listXp(userId: string): Promise<XpEventRecord[]> {
    const rows = await this.db.select().from(xpEvents).where(eq(xpEvents.userId, userId));
    return rows.map(xpRecord);
  }

  async listEnergy(userId: string, usedOn: string): Promise<EnergyEventRecord[]> {
    const rows = await this.db
      .select()
      .from(energyEvents)
      .where(and(eq(energyEvents.userId, userId), eq(energyEvents.usedOn, usedOn)));
    return rows.map(energyRecord);
  }

  async spendEnergy(event: EnergyEventRecord, limit: number): Promise<{ spent: boolean; used: number }> {
    return this.db.transaction(async (tx) => {
      // Serialise spends per user and day across every server instance.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`energy:${event.userId}:${event.usedOn}`}))`);
      const [row] = await tx
        .select({ used: count() })
        .from(energyEvents)
        .where(and(eq(energyEvents.userId, event.userId), eq(energyEvents.usedOn, event.usedOn)));
      const used = Number(row?.used ?? 0);
      if (used >= limit) return { spent: false, used };
      await tx.insert(energyEvents).values(energyValues(event));
      return { spent: true, used: used + 1 };
    });
  }

  async getStudentProfile(userId: string): Promise<StudentProfileRecord | null> {
    const [row] = await this.db.select().from(studentProfiles).where(eq(studentProfiles.userId, userId)).limit(1);
    if (!row) return null;
    return { ...row, onboardedAt: iso(row.onboardedAt), createdAt: iso(row.createdAt) ?? "", updatedAt: iso(row.updatedAt) ?? "" };
  }

  async upsertStudentProfile(profile: StudentProfileRecord): Promise<void> {
    const values = {
      ...profile,
      onboardedAt: profile.onboardedAt ? at(profile.onboardedAt) : null,
      createdAt: at(profile.createdAt),
      updatedAt: at(profile.updatedAt),
    };
    const { userId, createdAt, ...patch } = values;
    void userId;
    void createdAt;
    await this.db.insert(studentProfiles).values(values).onConflictDoUpdate({ target: studentProfiles.userId, set: patch });
  }

  async studentCodeTaken(code: string): Promise<boolean> {
    const rows = await this.db.select({ id: studentProfiles.userId }).from(studentProfiles).where(eq(studentProfiles.studentCode, code)).limit(1);
    return rows.length > 0;
  }

  async insertQuestionReport(report: QuestionReportRecord): Promise<InsertResult> {
    const inserted = await this.db
      .insert(questionReports)
      .values({ ...report, createdAt: at(report.createdAt) })
      .onConflictDoNothing()
      .returning({ id: questionReports.id });
    return inserted.length > 0 ? "inserted" : "duplicate";
  }

  async listReportedQuestionIds(userId: string): Promise<string[]> {
    const rows = await this.db.select({ id: questionReports.questionId }).from(questionReports).where(eq(questionReports.userId, userId));
    return rows.map((row) => row.id);
  }

  async listAllQuestionReports(): Promise<QuestionReportRecord[]> {
    const rows = await this.db.select().from(questionReports);
    return rows.map((row) => ({ ...row, reason: row.reason as QuestionReportRecord["reason"], createdAt: iso(row.createdAt) ?? "" }));
  }

  async listAllDocumentReports() {
    const rows = await this.db.select({ documentId: documents.id, createdAt: documents.createdAt, buildReport: documents.buildReport }).from(documents);
    return rows.map((row) => ({ documentId: row.documentId, createdAt: iso(row.createdAt) ?? "", buildReport: row.buildReport ?? null }));
  }

  async insertEnergy(event: EnergyEventRecord): Promise<InsertResult> {
    const inserted = await this.db.insert(energyEvents).values(energyValues(event)).onConflictDoNothing().returning({ id: energyEvents.id });
    return inserted.length > 0 ? "inserted" : "duplicate";
  }

  async listPlans(userId: string): Promise<PlanRecord[]> {
    const rows = await this.db.select().from(studyPlans).where(eq(studyPlans.userId, userId));
    return rows.map(planRecord);
  }

  async getPlan(id: string): Promise<PlanRecord | null> {
    const [row] = await this.db.select().from(studyPlans).where(eq(studyPlans.id, id)).limit(1);
    return row ? planRecord(row) : null;
  }

  async getActivePlanForCourse(courseId: string): Promise<PlanRecord | null> {
    const [row] = await this.db
      .select()
      .from(studyPlans)
      .where(and(eq(studyPlans.courseId, courseId), eq(studyPlans.status, "active")))
      .limit(1);
    return row ? planRecord(row) : null;
  }

  async insertPlan(plan: PlanRecord, tasks: TaskRecord[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(studyPlans)
        .set({ status: "completed", updatedAt: new Date() })
        .where(and(eq(studyPlans.courseId, plan.courseId), eq(studyPlans.status, "active")));
      await tx.insert(studyPlans).values(planValues(plan));
      if (tasks.length) await tx.insert(studyTasks).values(tasks.map(taskValues));
    });
  }

  async listTasks(planId: string): Promise<TaskRecord[]> {
    const rows = await this.db.select().from(studyTasks).where(eq(studyTasks.planId, planId));
    return rows.map(taskRecord).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async getTask(id: string): Promise<TaskRecord | null> {
    const [row] = await this.db.select().from(studyTasks).where(eq(studyTasks.id, id)).limit(1);
    return row ? taskRecord(row) : null;
  }

  async updateTask(id: string, patch: Partial<TaskRecord>): Promise<void> {
    await this.db.update(studyTasks).set(taskPatch(patch)).where(eq(studyTasks.id, id));
  }

  async updatePlan(id: string, patch: Partial<PlanRecord>): Promise<void> {
    await this.db.update(studyPlans).set(planPatch(patch)).where(eq(studyPlans.id, id));
  }

  async insertMaterial(material: MaterialRecord, cards: CardRecord[], quiz: QuestionRecord[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.insert(materials).values(materialValues(material));
      if (cards.length) await tx.insert(flashcards).values(cards.map(cardValues));
      if (quiz.length) await tx.insert(questions).values(quiz.map(questionValues));
    });
  }

  async listMaterials(courseId: string): Promise<MaterialRecord[]> {
    const rows = await this.db.select().from(materials).where(eq(materials.courseId, courseId));
    return rows.map(materialRecord);
  }

  async getMaterial(id: string): Promise<MaterialRecord | null> {
    const [row] = await this.db.select().from(materials).where(eq(materials.id, id)).limit(1);
    return row ? materialRecord(row) : null;
  }

  async listCards(materialId: string): Promise<CardRecord[]> {
    const rows = await this.db.select().from(flashcards).where(eq(flashcards.materialId, materialId));
    return rows.map(cardRecord);
  }

  async getCard(id: string): Promise<CardRecord | null> {
    const [row] = await this.db.select().from(flashcards).where(eq(flashcards.id, id)).limit(1);
    return row ? cardRecord(row) : null;
  }

  async updateCard(id: string, patch: Partial<CardRecord>): Promise<void> {
    await this.db.update(flashcards).set(cardPatch(patch)).where(eq(flashcards.id, id));
  }

  async insertSession(session: SessionRecord, learn: LearnStateRecord): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.insert(dhiSessions).values(sessionValues(session));
      await tx.insert(learnStates).values(learnValues(learn));
    });
  }

  async getSession(id: string): Promise<SessionRecord | null> {
    const [row] = await this.db.select().from(dhiSessions).where(eq(dhiSessions.id, id)).limit(1);
    return row ? sessionRecord(row) : null;
  }

  async updateSession(id: string, patch: Partial<SessionRecord>): Promise<void> {
    await this.db.update(dhiSessions).set(sessionPatch(patch)).where(eq(dhiSessions.id, id));
  }

  async listSessionsForCourse(userId: string, conceptIds: string[]): Promise<SessionRecord[]> {
    if (conceptIds.length === 0) return [];
    const rows = await this.db
      .select()
      .from(dhiSessions)
      .where(and(eq(dhiSessions.userId, userId), inArray(dhiSessions.conceptId, conceptIds)));
    return rows.map(sessionRecord);
  }

  async getLearnState(sessionId: string): Promise<LearnStateRecord | null> {
    const [row] = await this.db.select().from(learnStates).where(eq(learnStates.sessionId, sessionId)).limit(1);
    return row ? learnRecord(row) : null;
  }

  async updateLearnState(sessionId: string, patch: Partial<LearnStateRecord>): Promise<void> {
    await this.db.update(learnStates).set(learnPatch(patch)).where(eq(learnStates.sessionId, sessionId));
  }

  async listMessages(sessionId: string): Promise<MessageRecord[]> {
    const rows = await this.db.select().from(dhiMessages).where(eq(dhiMessages.sessionId, sessionId));
    return rows.map(messageRecord).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async insertMessage(message: MessageRecord): Promise<void> {
    await this.db.insert(dhiMessages).values(messageValues(message));
  }

  async countProMessages(userId: string, fromIso: string, toIso: string): Promise<number> {
    const rows = await this.db
      .select({ id: dhiMessages.id })
      .from(dhiMessages)
      .innerJoin(dhiSessions, eq(dhiMessages.sessionId, dhiSessions.id))
      .where(
        and(
          eq(dhiSessions.userId, userId),
          eq(dhiMessages.pro, true),
          gte(dhiMessages.createdAt, at(fromIso)),
          lt(dhiMessages.createdAt, at(toIso)),
        ),
      );
    return rows.length;
  }

  async insertPlacement(row: PlacementAttemptRecord): Promise<void> {
    await this.db.insert(placementAttempts).values(placementValues(row));
  }

  async getPlacement(id: string): Promise<PlacementAttemptRecord | null> {
    const [found] = await this.db.select().from(placementAttempts).where(eq(placementAttempts.id, id)).limit(1);
    return found ? placementRecord(found) : null;
  }

  async updatePlacement(id: string, patch: Partial<PlacementAttemptRecord>): Promise<void> {
    await this.db.update(placementAttempts).set(placementPatch(patch)).where(eq(placementAttempts.id, id));
  }

  async listRivals(): Promise<RivalRecord[]> {
    const rows = await this.db.select().from(leagueRivals);
    return rows.map((row) => ({ id: row.id, displayName: row.displayName, xp: row.xp, streak: row.streak }));
  }

  async getVideoGrant(userId: string, monthKey: string): Promise<VideoGrantRecord | null> {
    const [row] = await this.db
      .select()
      .from(videoGrants)
      .where(and(eq(videoGrants.userId, userId), eq(videoGrants.monthKey, monthKey)))
      .limit(1);
    return row ?? null;
  }

  async upsertVideoGrant(row: VideoGrantRecord): Promise<void> {
    await this.db
      .insert(videoGrants)
      .values(row)
      .onConflictDoUpdate({
        target: [videoGrants.userId, videoGrants.monthKey],
        set: { used: row.used },
      });
  }
}

function userRecord(row: typeof users.$inferSelect): UserRecord {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    image: row.image,
    emailVerified: row.emailVerified,
    examTrack: row.examTrack,
    languageMode: row.languageMode,
    tier: row.tier,
    timezone: row.timezone,
    createdAt: iso(row.createdAt) ?? new Date(0).toISOString(),
    updatedAt: iso(row.updatedAt) ?? new Date(0).toISOString(),
  };
}

function userValues(user: UserRecord) {
  return { ...user, createdAt: at(user.createdAt), updatedAt: at(user.updatedAt) };
}

function userPatch(patch: Partial<UserRecord>) {
  return {
    ...patch,
    createdAt: patch.createdAt ? at(patch.createdAt) : undefined,
    updatedAt: patch.updatedAt ? at(patch.updatedAt) : undefined,
  };
}

function courseRecord(row: typeof courses.$inferSelect): CourseRecord {
  return {
    ...row,
    status: row.status as CourseRecord["status"],
    examDate: day(row.examDate),
    preparedAt: iso(row.preparedAt),
    createdAt: iso(row.createdAt) ?? "",
    updatedAt: iso(row.updatedAt) ?? "",
  };
}

function courseValues(course: CourseRecord) {
  return {
    ...course,
    status: course.status ?? "active",
    preparedAt: course.preparedAt ? at(course.preparedAt) : null,
    createdAt: at(course.createdAt),
    updatedAt: at(course.updatedAt),
  };
}

function documentRecord(row: typeof documents.$inferSelect): DocumentRecord {
  return { ...row, createdAt: iso(row.createdAt) ?? "", updatedAt: iso(row.updatedAt) ?? "" };
}

function documentValues(document: DocumentRecord) {
  return { ...document, buildReport: document.buildReport ?? null, createdAt: at(document.createdAt), updatedAt: at(document.updatedAt) };
}

function documentPatch(patch: Partial<DocumentRecord>) {
  return {
    ...patch,
    createdAt: patch.createdAt ? at(patch.createdAt) : undefined,
    updatedAt: patch.updatedAt ? at(patch.updatedAt) : undefined,
  };
}

function conceptRecord(row: typeof concepts.$inferSelect): ConceptRecord {
  return {
    id: row.id,
    documentId: row.documentId,
    courseId: row.courseId,
    parentId: row.parentId,
    title: row.title,
    summary: row.summary,
    terms: row.terms ?? [],
    pageStart: row.pageStart,
    pageEnd: row.pageEnd,
    sortOrder: row.sortOrder,
    createdAt: iso(row.createdAt) ?? "",
    misconceptions: row.misconceptions ?? [],
  };
}

function conceptValues(concept: ConceptRecord) {
  return { ...concept, misconceptions: concept.misconceptions ?? [], createdAt: at(concept.createdAt) };
}

function questionRecord(row: typeof questions.$inferSelect): QuestionRecord {
  return { ...row, choices: row.choices ?? [] };
}

function questionValues(question: QuestionRecord) {
  return { ...question, choiceNotes: question.choiceNotes ?? null };
}

function masteryRecord(row: typeof mastery.$inferSelect): MasteryRecord {
  return {
    ...row,
    lastReviewedAt: iso(row.lastReviewedAt),
    createdAt: iso(row.createdAt) ?? "",
    updatedAt: iso(row.updatedAt) ?? "",
  };
}

function masteryValues(row: MasteryRecord) {
  return {
    ...row,
    lastReviewedAt: row.lastReviewedAt ? at(row.lastReviewedAt) : null,
    createdAt: at(row.createdAt),
    updatedAt: at(row.updatedAt),
  };
}

function eventRecord(row: typeof conceptEvents.$inferSelect): ConceptEventRecord {
  return { ...row, createdAt: iso(row.createdAt) ?? "" };
}

function eventValues(event: ConceptEventRecord) {
  return { ...event, createdAt: at(event.createdAt) };
}

function xpRecord(row: typeof xpEvents.$inferSelect): XpEventRecord {
  return { ...row, metadata: row.metadata ?? null, createdAt: iso(row.createdAt) ?? "" };
}

function xpValues(event: XpEventRecord) {
  return { ...event, createdAt: at(event.createdAt) };
}

function energyRecord(row: typeof energyEvents.$inferSelect): EnergyEventRecord {
  return { ...row, usedOn: day(row.usedOn), createdAt: iso(row.createdAt) ?? "" };
}

function energyValues(event: EnergyEventRecord) {
  return { ...event, createdAt: at(event.createdAt) };
}

function planRecord(row: typeof studyPlans.$inferSelect): PlanRecord {
  return { ...row, kind: row.kind as PlanRecord["kind"], examDate: day(row.examDate), createdAt: iso(row.createdAt) ?? "", updatedAt: iso(row.updatedAt) ?? "" };
}

function planValues(plan: PlanRecord) {
  return { ...plan, kind: plan.kind ?? "chapter", createdAt: at(plan.createdAt), updatedAt: at(plan.updatedAt) };
}

function planPatch(patch: Partial<PlanRecord>) {
  return {
    ...patch,
    createdAt: patch.createdAt ? at(patch.createdAt) : undefined,
    updatedAt: patch.updatedAt ? at(patch.updatedAt) : undefined,
  };
}

function taskRecord(row: typeof studyTasks.$inferSelect): TaskRecord {
  return {
    ...row,
    scheduledOn: day(row.scheduledOn),
    completedAt: iso(row.completedAt),
    createdAt: iso(row.createdAt) ?? "",
  };
}

function taskValues(task: TaskRecord) {
  return { ...task, completedAt: task.completedAt ? at(task.completedAt) : null, createdAt: at(task.createdAt) };
}

function taskPatch(patch: Partial<TaskRecord>) {
  return {
    conceptId: patch.conceptId,
    scheduledOn: patch.scheduledOn,
    title: patch.title,
    activity: patch.activity,
    durationMin: patch.durationMin,
    status: patch.status,
    sortOrder: patch.sortOrder,
    completedAt: patch.completedAt === undefined ? undefined : patch.completedAt ? at(patch.completedAt) : null,
  };
}

function materialRecord(row: typeof materials.$inferSelect): MaterialRecord {
  return { ...row, guide: row.guide ?? null, createdAt: iso(row.createdAt) ?? "" };
}

function materialValues(material: MaterialRecord) {
  return { ...material, createdAt: at(material.createdAt) };
}

function cardRecord(row: typeof flashcards.$inferSelect): CardRecord {
  return { ...row, dueOn: day(row.dueOn), createdAt: iso(row.createdAt) ?? "" };
}

function cardValues(card: CardRecord) {
  return { ...card, createdAt: at(card.createdAt) };
}

function cardPatch(patch: Partial<CardRecord>) {
  return { ...patch, createdAt: patch.createdAt ? at(patch.createdAt) : undefined };
}

function sessionRecord(row: typeof dhiSessions.$inferSelect): SessionRecord {
  return { ...row, openedAt: iso(row.openedAt) ?? "", closedAt: iso(row.closedAt) };
}

function sessionValues(session: SessionRecord) {
  return { ...session, openedAt: at(session.openedAt), closedAt: session.closedAt ? at(session.closedAt) : null };
}

function sessionPatch(patch: Partial<SessionRecord>) {
  return {
    conceptId: patch.conceptId,
    documentId: patch.documentId,
    taskId: patch.taskId,
    language: patch.language,
    openedAt: patch.openedAt ? at(patch.openedAt) : undefined,
    closedAt: patch.closedAt === undefined ? undefined : patch.closedAt ? at(patch.closedAt) : null,
  };
}

function learnRecord(row: typeof learnStates.$inferSelect): LearnStateRecord {
  return {
    ...row,
    answeredIds: row.answeredIds ?? [],
    createdAt: iso(row.createdAt) ?? "",
    updatedAt: iso(row.updatedAt) ?? "",
  };
}

function learnValues(state: LearnStateRecord) {
  return { ...state, createdAt: at(state.createdAt), updatedAt: at(state.updatedAt) };
}

function learnPatch(patch: Partial<LearnStateRecord>) {
  return {
    ...patch,
    createdAt: patch.createdAt ? at(patch.createdAt) : undefined,
    updatedAt: patch.updatedAt ? at(patch.updatedAt) : undefined,
  };
}

function messageRecord(row: typeof dhiMessages.$inferSelect): MessageRecord {
  return { ...row, citations: row.citations ?? [], createdAt: iso(row.createdAt) ?? "" };
}

function messageValues(message: MessageRecord) {
  return { ...message, createdAt: at(message.createdAt) };
}

function placementRecord(row: typeof placementAttempts.$inferSelect): PlacementAttemptRecord {
  return { ...row, asked: row.asked ?? [], createdAt: iso(row.createdAt) ?? "", updatedAt: iso(row.updatedAt) ?? "" };
}

function placementValues(row: PlacementAttemptRecord) {
  return { ...row, createdAt: at(row.createdAt), updatedAt: at(row.updatedAt) };
}

function placementPatch(patch: Partial<PlacementAttemptRecord>) {
  return {
    ...patch,
    createdAt: patch.createdAt ? at(patch.createdAt) : undefined,
    updatedAt: patch.updatedAt ? at(patch.updatedAt) : undefined,
  };
}
