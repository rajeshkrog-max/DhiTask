/**
 * Persistence records shared by the JSON repository and the Drizzle repository.
 *
 * These are storage rows, not HTTP DTOs. Dates on the plan are `YYYY-MM-DD`.
 * Instants are ISO-8601. Both repositories must round-trip every field listed
 * here — the service layer does not care which adapter is underneath.
 */

export type ExamTrack = "cbse" | "icse" | "neet" | "jee" | "upsc" | "university";
export type Tier = "free" | "pro" | "ultra";
export type Language = "english" | "hinglish";
export type Goal = "short_quiz" | "test" | "final_exam" | "just_learning";
export type Activity = "learn" | "flashcards" | "quiz" | "practice_exam" | "exam_day";
export type EventSource = "placement" | "warmup" | "flashcard" | "quiz";
export type Outcome = "correct" | "incorrect" | "unknown";
export type MaterialKind = "flashcards" | "quiz" | "guide" | "video";
export type Difficulty = "easy" | "medium" | "hard";
export type LearnStage = "cards" | "warmup" | "chat" | "done";

export type UserRecord = {
  id: string;
  email: string;
  name: string;
  image: string | null;
  emailVerified: boolean;
  examTrack: ExamTrack | null;
  languageMode: Language;
  tier: Tier;
  timezone: string;
  createdAt: string;
  updatedAt: string;
};

export type CourseRecord = {
  id: string;
  userId: string;
  title: string;
  examTrack: ExamTrack;
  subject: string;
  classLevel: string | null;
  examDate: string;
  createdAt: string;
  updatedAt: string;
  /**
   * In the app a course is a **chapter** inside a subject (`subject`).
   * planned = typed in while planning, no notes yet; active = has notes;
   * prepared = every step done, personal notes written. Absent = active.
   */
  status?: ChapterStatus;
  /** Set when the chapter was copied from a ready sample (src/server/samples). */
  sampleId?: string | null;
  preparedAt?: string | null;
  /** The student's personal chapter notes (docs/PRODUCT_FLOW.md §7). */
  preparedNotes?: PreparedNotes | null;
};

export type ChapterStatus = "planned" | "active" | "prepared";

export type PreparedNotesSection = {
  conceptId: string;
  title: string;
  /** The idea in plain words, as Dhi would explain it to this student. */
  simple: string;
  keyPoints: string[];
  terms: { term: string; meaning: string }[];
  /** Mistakes this student made, with the fix. Empty when none. */
  mixUps: { wrong: string; fix: string }[];
  memoryHook: string | null;
  page: number | null;
};

export type PreparedNotes = {
  version: 1;
  builtWith: "ai" | "rules";
  intro: string;
  sections: PreparedNotesSection[];
  /** One-page revision sheet: the lines to read the night before. */
  revision: string[];
  /** Questions this student got wrong, kept for one more try. */
  practice: { prompt: string; answer: string; explanation: string }[];
  createdAt: string;
};

export type DocumentRecord = {
  id: string;
  userId: string;
  courseId: string;
  title: string;
  source: "pdf" | "ncert" | "notes";
  storageKey: string;
  mimeType: string;
  pageCount: number | null;
  status: "uploaded" | "processing" | "ready" | "failed";
  error: string | null;
  /** How the course was built: AI or rules, OCR pages, quality-gate counts (server/ai/ingest.ts BuildReport). */
  buildReport?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
};

export type PageRecord = {
  id: string;
  documentId: string;
  pageNumber: number;
  text: string;
};

export type ConceptRecord = {
  id: string;
  documentId: string;
  courseId: string;
  parentId: string | null;
  title: string;
  summary: string;
  terms: string[];
  pageStart: number | null;
  pageEnd: number | null;
  sortOrder: number;
  createdAt: string;
  /** Common wrong beliefs about this topic (AI course builder). Absent on older rows. */
  misconceptions?: string[];
};

export type QuestionRecord = {
  id: string;
  conceptId: string;
  materialId: string | null;
  pool: "placement" | "warmup" | "quiz" | "both";
  format: "mcq" | "true_false";
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  sourcePage: number | null;
  sortOrder: number;
  /** Per choice: the misunderstanding a wrong pick reveals; null for the right choice. Absent on older rows. */
  choiceNotes?: (string | null)[] | null;
};

export type MasteryRecord = {
  id: string;
  userId: string;
  conceptId: string;
  score: number;
  decayedScore: number;
  reviewCount: number;
  lastReviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ConceptEventRecord = {
  id: string;
  userId: string;
  conceptId: string;
  courseId: string;
  source: EventSource;
  outcome: Outcome;
  itemId: string;
  dedupeKey: string;
  createdAt: string;
};

export type XpEventRecord = {
  id: string;
  userId: string;
  conceptId: string | null;
  kind: "session" | "review" | "quiz" | "adjustment" | "placement" | "warmup" | "flashcard" | "plan";
  amount: number;
  dedupeKey: string;
  metadata: Record<string, string | number> | null;
  createdAt: string;
};

export type EnergyEventRecord = {
  id: string;
  userId: string;
  documentId: string | null;
  reason: "plan" | "material" | "upload";
  refId: string;
  usedOn: string;
  createdAt: string;
};

export type PlanRecord = {
  id: string;
  userId: string;
  courseId: string;
  title: string;
  goal: Goal;
  examDate: string;
  status: "draft" | "active" | "completed";
  dailyMinutes: number;
  /** trial = the 7-day plan; chapter = one chapter of the full roadmap. Absent = chapter. */
  kind?: "trial" | "chapter";
  totalTasks: number;
  completedTasks: number;
  createdAt: string;
  updatedAt: string;
};

export type TaskRecord = {
  id: string;
  planId: string;
  conceptId: string | null;
  scheduledOn: string;
  title: string;
  activity: Activity;
  durationMin: number;
  status: "planned" | "done" | "skipped";
  sortOrder: number;
  completedAt: string | null;
  createdAt: string;
};

export type GuideSection = { heading: string; body: string; page: number | null };

export type MaterialRecord = {
  id: string;
  userId: string;
  courseId: string;
  conceptId: string | null;
  kind: MaterialKind;
  title: string;
  difficulty: Difficulty;
  note: string;
  proModel: boolean;
  guide: GuideSection[] | null;
  createdAt: string;
};

export type CardRecord = {
  id: string;
  userId: string;
  conceptId: string;
  materialId: string | null;
  front: string;
  back: string;
  testedConcept: string;
  sourcePage: number | null;
  ease: number;
  intervalDays: number;
  dueOn: string;
  reps: number;
  lapses: number;
  createdAt: string;
};

export type SessionRecord = {
  id: string;
  userId: string;
  conceptId: string;
  documentId: string | null;
  taskId: string | null;
  language: Language;
  openedAt: string;
  closedAt: string | null;
};

export type CitationRecord = {
  documentId: string;
  page: number;
  quote?: string;
  label?: string;
};

export type MessageRecord = {
  id: string;
  sessionId: string;
  role: "student" | "dhi" | "system";
  body: string;
  citations: CitationRecord[];
  pro: boolean;
  createdAt: string;
};

export type LearnStateRecord = {
  sessionId: string;
  stage: LearnStage;
  warmupCorrect: number;
  warmupAnswered: number;
  answeredIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type PlacementAttemptRecord = {
  id: string;
  userId: string;
  courseId: string;
  finished: boolean;
  asked: { questionId: string; conceptId: string; outcome: Outcome }[];
  createdAt: string;
  updatedAt: string;
};

export type RivalRecord = {
  id: string;
  displayName: string;
  xp: number;
  streak: number;
};

export type VideoGrantRecord = {
  id: string;
  userId: string;
  monthKey: string;
  used: number;
};

export type ReportReason = "wrong_answer" | "two_correct" | "confusing" | "not_in_notes" | "other";

/** A student flagged a question. The question is hidden for that student (docs/QUALITY.md). */
export type QuestionReportRecord = {
  id: string;
  userId: string;
  questionId: string;
  conceptId: string;
  courseId: string;
  reason: ReportReason;
  note: string | null;
  createdAt: string;
};

/** What Dhi learned in the welcome chat (docs/decisions/0005-welcome-and-student-profile.md). */
export type StudentProfileRecord = {
  userId: string;
  studentCode: string;
  fullName: string;
  callName: string;
  grade: string | null;
  board: string | null;
  targetExams: string[];
  school: string | null;
  hardSubjects: string[];
  struggles: string[];
  schoolUntil: string | null;
  extraClasses: string | null;
  homeworkLoad: string | null;
  examFeeling: string | null;
  dailyMinutes: number;
  studyTime?: string | null;
  focusMinutes?: number;
  trial?: TrialSettings | null;
  roadmap?: RoadmapSettings | null;
  onboardedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TrialSettings = { courseId: string; start: string; end: string };

export type RoadmapSettings = {
  mode: "exam" | "days";
  start: string;
  /** Exclusive end: the exam date, or the day after the last planned day. */
  end: string;
  restWeekdays: number[];
  chapters: { id: string; weak: boolean; days: number | null }[];
  createdAt: string;
};

export type StoreData = {
  users: UserRecord[];
  courses: CourseRecord[];
  documents: DocumentRecord[];
  pages: PageRecord[];
  concepts: ConceptRecord[];
  questions: QuestionRecord[];
  mastery: MasteryRecord[];
  conceptEvents: ConceptEventRecord[];
  xpEvents: XpEventRecord[];
  energyEvents: EnergyEventRecord[];
  plans: PlanRecord[];
  tasks: TaskRecord[];
  materials: MaterialRecord[];
  cards: CardRecord[];
  sessions: SessionRecord[];
  messages: MessageRecord[];
  learnStates: LearnStateRecord[];
  placements: PlacementAttemptRecord[];
  rivals: RivalRecord[];
  videoGrants: VideoGrantRecord[];
  /** Optional so data files written before reports existed still load. */
  questionReports?: QuestionReportRecord[];
  studentProfiles?: StudentProfileRecord[];
};
