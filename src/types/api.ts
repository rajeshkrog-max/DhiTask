/**
 * Typed HTTP contract for the DHIRISE API.
 *
 * Milestone 1 ships the types and a server stub (`src/server/dhirise-api.ts`).
 * Route handlers, aside from `GET /api/v1/health`, are intentionally not
 * mounted yet — the landing page must not call them.
 *
 * Envelope:
 *   success → `{ ok: true, data }`
 *   failure → `{ ok: false, error: { code, message } }`
 *
 * Field names track the Drizzle tables in `src/db/schema`. When a column
 * changes, update the matching DTO in this file in the same change.
 */

export type ExamTrackId = "cbse" | "icse" | "neet" | "jee" | "upsc" | "university";
export type PlanTierId = "free" | "pro" | "ultra";
export type LanguageModeId = "english" | "hinglish";
export type DocumentSourceId = "pdf" | "ncert" | "notes";
export type ActivityId = "learn" | "flashcards" | "quiz" | "practice_exam" | "exam_day";
export type TaskStatusId = "planned" | "done" | "skipped";
export type ReviewGradeId = "again" | "hard" | "good" | "easy";

export type ApiErrorCode =
  | "not_implemented"
  | "unauthorized"
  | "not_found"
  | "invalid_input"
  | "energy_exceeded"
  | "upstream_failed";

export type ApiFailure = {
  ok: false;
  error: {
    code: ApiErrorCode;
    message: string;
  };
};

export type ApiSuccess<T> = {
  ok: true;
  data: T;
};

export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

export type HealthDTO = {
  service: "dhirise";
  /** `json` is the zero-config file repository. `postgres` means DATABASE_URL is set. */
  database: "json" | "postgres";
  /** `demo` is the local Rajesh session. `better-auth` means email OTP can run. */
  auth: "demo" | "better-auth";
};

export type CourseDTO = {
  id: string;
  title: string;
  examTrack: ExamTrackId;
  subject: string;
  classLevel: string | null;
  examDate: string;
};

export type CreateCourseInput = {
  title: string;
  examTrack: ExamTrackId;
  subject: string;
  classLevel?: string;
  examDate: string;
};

export type DocumentDTO = {
  id: string;
  courseId: string;
  title: string;
  source: DocumentSourceId;
  status: "uploaded" | "processing" | "ready" | "failed";
  pageCount: number | null;
};

export type CreateDocumentInput = {
  courseId: string;
  title: string;
  source: DocumentSourceId;
};

export type CitationDTO = {
  documentId: string;
  page: number;
  quote?: string;
};

export type StudyTaskDTO = {
  id: string;
  title: string;
  scheduledOn: string;
  activity: ActivityId;
  durationMin: number;
  status: TaskStatusId;
  conceptId: string | null;
};

export type StudyPlanDTO = {
  id: string;
  courseId: string;
  title: string;
  examTrack: ExamTrackId;
  examDate: string;
  completedTasks: number;
  totalTasks: number;
  tasks: StudyTaskDTO[];
};

export type DhiSessionDTO = {
  id: string;
  conceptId: string;
  language: LanguageModeId;
};

export type DhiMessageDTO = {
  id: string;
  role: "student" | "dhi";
  body: string;
  citations: CitationDTO[];
};

export type SendDhiMessageInput = {
  sessionId: string;
  body: string;
};

export type ReviewFlashcardInput = {
  cardId: string;
  grade: ReviewGradeId;
};

export type ReviewFlashcardDTO = {
  cardId: string;
  dueOn: string;
  /** 0 when the anti-farming window rejects a repeat review. */
  xpAwarded: number;
};

export type MasteryRowDTO = {
  conceptId: string;
  title: string;
  /** Current score after decay, 0–1. */
  decayedScore: number;
  /** Score at the last real review, before decay. */
  score: number;
  lastReviewedAt: string | null;
};

export type EnergyDTO = {
  tier: PlanTierId;
  /** Materials Dhi will still read today. Studying does not spend energy. */
  remaining: number;
  limit: number;
  usedOn: string;
};

/**
 * The surface area Milestone 2 should implement.
 * Every method returns the envelope — callers do not catch for control flow.
 */
export type DhiriseApi = {
  createCourse(input: CreateCourseInput): Promise<ApiResult<CourseDTO>>;
  createDocument(input: CreateDocumentInput): Promise<ApiResult<DocumentDTO>>;
  getStudyPlan(planId: string): Promise<ApiResult<StudyPlanDTO>>;
  openDhiSession(input: {
    conceptId: string;
    language: LanguageModeId;
  }): Promise<ApiResult<DhiSessionDTO>>;
  sendDhiMessage(input: SendDhiMessageInput): Promise<ApiResult<DhiMessageDTO>>;
  reviewFlashcard(input: ReviewFlashcardInput): Promise<ApiResult<ReviewFlashcardDTO>>;
  getMastery(): Promise<ApiResult<MasteryRowDTO[]>>;
  getEnergy(): Promise<ApiResult<EnergyDTO>>;
};
