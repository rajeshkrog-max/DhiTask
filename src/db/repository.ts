/**
 * Repository contract.
 *
 * `JsonRepository` (no `DATABASE_URL`) and `DrizzleRepository` (Postgres +
 * pgvector) both implement this type. Services in `src/server` depend on the
 * interface only. UI code must not import this module — call `/api/v1`.
 *
 * Methods are small reads and writes. Mastery math, XP caps, and scheduling
 * stay in `src/server` so a repository cannot drift the rules.
 */
import type {
  CardRecord,
  ConceptEventRecord,
  ConceptRecord,
  CourseRecord,
  DocumentRecord,
  EnergyEventRecord,
  QuestionReportRecord,
  StudentProfileRecord,
  LearnStateRecord,
  MasteryRecord,
  MaterialRecord,
  MessageRecord,
  PageRecord,
  PlacementAttemptRecord,
  PlanRecord,
  QuestionRecord,
  RivalRecord,
  SessionRecord,
  TaskRecord,
  UserRecord,
  VideoGrantRecord,
  XpEventRecord,
} from "@/db/records";

export type InsertResult = "inserted" | "duplicate";

export interface DhiriseRepository {
  bootstrap(): Promise<void>;

  getUser(id: string): Promise<UserRecord | null>;
  insertUser(user: UserRecord): Promise<void>;
  updateUser(id: string, patch: Partial<UserRecord>): Promise<void>;

  listCourses(userId: string): Promise<CourseRecord[]>;
  getCourse(id: string): Promise<CourseRecord | null>;
  insertCourse(course: CourseRecord): Promise<void>;
  updateCourse(id: string, patch: Partial<CourseRecord>): Promise<void>;

  listDocuments(courseId: string): Promise<DocumentRecord[]>;
  getDocument(id: string): Promise<DocumentRecord | null>;
  insertDocument(document: DocumentRecord): Promise<void>;
  updateDocument(id: string, patch: Partial<DocumentRecord>): Promise<void>;

  insertPages(pages: PageRecord[]): Promise<void>;
  listPages(documentId: string): Promise<PageRecord[]>;
  getPage(documentId: string, pageNumber: number): Promise<PageRecord | null>;

  listConcepts(courseId: string): Promise<ConceptRecord[]>;
  getConcept(id: string): Promise<ConceptRecord | null>;
  insertConcepts(concepts: ConceptRecord[]): Promise<void>;

  listQuestionsForConcepts(conceptIds: string[]): Promise<QuestionRecord[]>;
  getQuestion(id: string): Promise<QuestionRecord | null>;
  insertQuestions(questions: QuestionRecord[]): Promise<void>;

  listMastery(userId: string): Promise<MasteryRecord[]>;
  getMastery(userId: string, conceptId: string): Promise<MasteryRecord | null>;
  upsertMastery(row: MasteryRecord): Promise<void>;

  insertConceptEvent(event: ConceptEventRecord): Promise<InsertResult>;
  listConceptEvents(userId: string, courseId?: string): Promise<ConceptEventRecord[]>;

  insertXp(event: XpEventRecord): Promise<InsertResult>;
  listXp(userId: string): Promise<XpEventRecord[]>;

  listEnergy(userId: string, usedOn: string): Promise<EnergyEventRecord[]>;
  insertEnergy(event: EnergyEventRecord): Promise<InsertResult>;
  getStudentProfile(userId: string): Promise<StudentProfileRecord | null>;
  /** Insert or replace the student's profile (one row per user). */
  upsertStudentProfile(profile: StudentProfileRecord): Promise<void>;
  /** True when another student already holds this public code. */
  studentCodeTaken(code: string): Promise<boolean>;
  /** One report per student per question; a second report is a duplicate. */
  insertQuestionReport(report: QuestionReportRecord): Promise<InsertResult>;
  listReportedQuestionIds(userId: string): Promise<string[]>;
  /** For the quality numbers only (aggregated, never shown per student). */
  listAllQuestionReports(): Promise<QuestionReportRecord[]>;
  listAllDocumentReports(): Promise<{ documentId: string; createdAt: string; buildReport: Record<string, unknown> | null }[]>;
  /**
   * Count today's energy and record one more unit in a single atomic step.
   * Returns `spent: false` when `limit` is already reached. Two parallel
   * requests can never both take the last unit.
   */
  spendEnergy(event: EnergyEventRecord, limit: number): Promise<{ spent: boolean; used: number }>;

  listPlans(userId: string): Promise<PlanRecord[]>;
  getPlan(id: string): Promise<PlanRecord | null>;
  getActivePlanForCourse(courseId: string): Promise<PlanRecord | null>;
  insertPlan(plan: PlanRecord, tasks: TaskRecord[]): Promise<void>;
  listTasks(planId: string): Promise<TaskRecord[]>;
  getTask(id: string): Promise<TaskRecord | null>;
  updateTask(id: string, patch: Partial<TaskRecord>): Promise<void>;
  updatePlan(id: string, patch: Partial<PlanRecord>): Promise<void>;

  insertMaterial(material: MaterialRecord, cards: CardRecord[], questions: QuestionRecord[]): Promise<void>;
  listMaterials(courseId: string): Promise<MaterialRecord[]>;
  getMaterial(id: string): Promise<MaterialRecord | null>;
  listCards(materialId: string): Promise<CardRecord[]>;
  getCard(id: string): Promise<CardRecord | null>;
  updateCard(id: string, patch: Partial<CardRecord>): Promise<void>;

  insertSession(session: SessionRecord, learn: LearnStateRecord): Promise<void>;
  getSession(id: string): Promise<SessionRecord | null>;
  updateSession(id: string, patch: Partial<SessionRecord>): Promise<void>;
  listSessionsForCourse(userId: string, conceptIds: string[]): Promise<SessionRecord[]>;
  getLearnState(sessionId: string): Promise<LearnStateRecord | null>;
  updateLearnState(sessionId: string, patch: Partial<LearnStateRecord>): Promise<void>;
  listMessages(sessionId: string): Promise<MessageRecord[]>;
  insertMessage(message: MessageRecord): Promise<void>;
  countProMessages(userId: string, fromIso: string, toIso: string): Promise<number>;

  insertPlacement(row: PlacementAttemptRecord): Promise<void>;
  getPlacement(id: string): Promise<PlacementAttemptRecord | null>;
  updatePlacement(id: string, patch: Partial<PlacementAttemptRecord>): Promise<void>;

  listRivals(): Promise<RivalRecord[]>;

  getVideoGrant(userId: string, monthKey: string): Promise<VideoGrantRecord | null>;
  upsertVideoGrant(row: VideoGrantRecord): Promise<void>;
}
