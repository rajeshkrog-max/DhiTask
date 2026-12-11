/**
 * Roadmap planner: the 7-day trial and the full multi-subject plan.
 * Pure functions, no database (tests/roadmap.test.ts).
 *
 * Plans are day-level, never clock times: students are humans, not robots
 * (docs/PRODUCT_FLOW.md). Each day lists small sessions sized to how long the
 * student can focus (15, 25 or 40 min).
 *
 * Shape of a micro-topic: learn + flashcards on one day, then a short test on
 * the next study day (a gap helps memory). Days left over become light
 * revision. The trial ends with a week test on day 7.
 *
 * Full roadmap:
 * 1. Study days = start … day before the exam, minus rest weekdays.
 * 2. The last ~15% of days (at most 4, only if there are 7+ days) are kept for
 *    revision and chapter tests.
 * 3. Chapters are ordered round-robin across subjects (weak subjects first),
 *    so the student switches subject between chapters and does not get bored.
 * 4. Each chapter gets a block of days in proportion to its work (topics ×
 *    weight; weak subjects weigh 1.5). A student can override any chapter's
 *    days; the rest is rebalanced around it.
 * 5. Inside a block, topics are spread like the trial. A chapter with no
 *    notes yet gets "add notes, then learn" placeholder days that are
 *    re-planned inside the same block once the notes arrive.
 */
import { addDays, eachDate, weekday } from "@/lib/dates";

export type PlanActivity = "learn" | "flashcards" | "quiz" | "practice_exam";

export type PlannedSession = {
  chapterId: string;
  conceptId: string | null;
  activity: PlanActivity;
  title: string;
  durationMin: number;
  date: string;
  sortOrder: number;
};

export type PlanTopic = { id: string; title: string };

export const REVIEW_MINUTES = 10;
export const TEST_MINUTES = 10;
export const WEEK_TEST_MINUTES = 20;
/** Topics assumed for a chapter whose notes are not uploaded yet. */
export const PLACEHOLDER_TOPICS = 5;

function titleFor(activity: PlanActivity, topic: string, revise = false): string {
  if (activity === "learn") return `Learn · ${topic}`;
  if (activity === "flashcards") return `${revise ? "Revise" : "Flashcards"} · ${topic}`;
  if (activity === "quiz") return `Test · ${topic}`;
  return topic;
}

/** Spread topics over `days` (learn + cards on the day, test on the next day), then fill free days with revision. */
export function spreadTopics(input: {
  chapterId: string;
  chapterTitle: string;
  topics: PlanTopic[];
  days: string[];
  focusMinutes: number;
  /** Put a week test on the last day (trial). */
  finalTest?: string;
  /** No notes yet: placeholder sessions without a topic. */
  placeholder?: boolean;
}): PlannedSession[] {
  const sessions: Omit<PlannedSession, "sortOrder">[] = [];
  const learningDays = input.finalTest ? input.days.slice(0, -1) : input.days;
  if (learningDays.length === 0 && !input.finalTest) return [];

  if (input.placeholder) {
    learningDays.forEach((date, index) => {
      sessions.push({
        chapterId: input.chapterId,
        conceptId: null,
        activity: "learn",
        title: index === 0 ? `Add notes & start · ${input.chapterTitle}` : `Learn · ${input.chapterTitle}`,
        durationMin: input.focusMinutes,
        date,
      });
    });
  } else if (learningDays.length > 0) {
    const topics = input.topics;
    const n = topics.length;
    const used = new Set<number>();
    topics.forEach((topic, index) => {
      const day = Math.min(learningDays.length - 1, Math.floor((index * learningDays.length) / Math.max(1, n)));
      used.add(day);
      sessions.push({ chapterId: input.chapterId, conceptId: topic.id, activity: "learn", title: titleFor("learn", topic.title), durationMin: input.focusMinutes, date: learningDays[day]! });
      sessions.push({ chapterId: input.chapterId, conceptId: topic.id, activity: "flashcards", title: titleFor("flashcards", topic.title), durationMin: REVIEW_MINUTES, date: learningDays[day]! });
      const testDay = Math.min(day + 1, learningDays.length - 1);
      used.add(testDay);
      sessions.push({ chapterId: input.chapterId, conceptId: topic.id, activity: "quiz", title: titleFor("quiz", topic.title), durationMin: TEST_MINUTES, date: learningDays[testDay]! });
    });
    // Free days → light revision of the topics learned so far, oldest first.
    let revise = 0;
    learningDays.forEach((date, day) => {
      if (used.has(day) || n === 0) return;
      const learnedBefore = topics.filter((_, index) => Math.floor((index * learningDays.length) / n) < day);
      const topic = learnedBefore[revise % Math.max(1, learnedBefore.length)];
      revise += 1;
      if (!topic) return;
      sessions.push({ chapterId: input.chapterId, conceptId: topic.id, activity: "flashcards", title: titleFor("flashcards", topic.title, true), durationMin: REVIEW_MINUTES, date });
    });
  }
  if (input.finalTest) {
    sessions.push({ chapterId: input.chapterId, conceptId: null, activity: "practice_exam", title: input.finalTest, durationMin: WEEK_TEST_MINUTES, date: input.days[input.days.length - 1]! });
  }
  return order(sessions);
}

function order(sessions: Omit<PlannedSession, "sortOrder">[]): PlannedSession[] {
  const rank: Record<PlanActivity, number> = { quiz: 0, learn: 1, flashcards: 2, practice_exam: 3 };
  return [...sessions]
    .sort((a, b) => a.date.localeCompare(b.date) || rank[a.activity] - rank[b.activity])
    .map((session, index) => ({ ...session, sortOrder: index }));
}

/** The 7-day trial for one chapter, starting today. */
export function trialPlan(input: { chapterId: string; chapterTitle: string; topics: PlanTopic[]; start: string; focusMinutes: number }): PlannedSession[] {
  const days = eachDate(input.start, addDays(input.start, 6));
  return spreadTopics({ ...input, days, finalTest: "Week test · " + input.chapterTitle });
}

export type RoadmapChapterInput = {
  id: string;
  title: string;
  subject: string;
  topics: PlanTopic[];
  /** Weak subjects get more time. */
  weak: boolean;
  /** Student override: exact number of study days for this chapter. */
  days?: number | null;
};

export type RoadmapInput = {
  start: string;
  /** Exam date (exclusive) or the last day of a "just plan days" roadmap + 1. */
  end: string;
  restWeekdays: number[];
  focusMinutes: number;
  chapters: RoadmapChapterInput[];
};

export type RoadmapBlock = { chapterId: string; title: string; subject: string; from: string; to: string; days: number };

export type RoadmapResult = {
  blocks: RoadmapBlock[];
  revisionDays: string[];
  sessions: PlannedSession[];
  studyDays: number;
  /** True when the chapters need more days than there are: each chapter was squeezed to fit. */
  tight: boolean;
};

export function studyDays(start: string, end: string, restWeekdays: number[]): string[] {
  if (end <= start) return [];
  const rest = new Set(restWeekdays);
  return eachDate(start, addDays(end, -1)).filter((iso) => !rest.has(weekday(iso)));
}

/** Round-robin across subjects (weak subjects first) so consecutive chapters switch subject. */
export function interleave(chapters: RoadmapChapterInput[]): RoadmapChapterInput[] {
  const bySubject = new Map<string, RoadmapChapterInput[]>();
  for (const chapter of chapters) bySubject.set(chapter.subject, [...(bySubject.get(chapter.subject) ?? []), chapter]);
  const subjects = [...bySubject.keys()].sort((a, b) => {
    const weakA = bySubject.get(a)!.some((chapter) => chapter.weak) ? 0 : 1;
    const weakB = bySubject.get(b)!.some((chapter) => chapter.weak) ? 0 : 1;
    return weakA - weakB;
  });
  const out: RoadmapChapterInput[] = [];
  let round = 0;
  while (out.length < chapters.length) {
    for (const subject of subjects) {
      const chapter = bySubject.get(subject)![round];
      if (chapter) out.push(chapter);
    }
    round += 1;
  }
  return out;
}

function workOf(chapter: RoadmapChapterInput): number {
  const topics = chapter.topics.length > 0 ? chapter.topics.length : PLACEHOLDER_TOPICS;
  return topics * (chapter.weak ? 1.5 : 1);
}

export function buildRoadmap(input: RoadmapInput): RoadmapResult {
  const days = studyDays(input.start, input.end, input.restWeekdays);
  const ordered = interleave(input.chapters);
  if (days.length === 0 || ordered.length === 0) return { blocks: [], revisionDays: [], sessions: [], studyDays: days.length, tight: ordered.length > 0 };

  const reserve = days.length >= 7 ? Math.min(4, Math.max(1, Math.round(days.length * 0.15))) : 0;
  const learning = days.slice(0, days.length - reserve);
  const revisionDays = days.slice(days.length - reserve);

  // Days per chapter: overrides first, the rest split by work, at least one day each.
  const fixed = ordered.filter((chapter) => chapter.days && chapter.days > 0);
  const flexible = ordered.filter((chapter) => !(chapter.days && chapter.days > 0));
  let fixedTotal = fixed.reduce((sum, chapter) => sum + (chapter.days ?? 0), 0);
  let tight = false;
  const alloc = new Map<string, number>();
  if (fixedTotal + flexible.length > learning.length) {
    // Not enough days: scale everything down, one day minimum.
    tight = true;
    const totalWork = ordered.reduce((sum, chapter) => sum + (chapter.days ?? workOf(chapter)), 0);
    for (const chapter of ordered) alloc.set(chapter.id, Math.max(1, Math.floor(((chapter.days ?? workOf(chapter)) / totalWork) * learning.length)));
  } else {
    for (const chapter of fixed) alloc.set(chapter.id, chapter.days!);
    const left = learning.length - fixedTotal;
    const work = flexible.reduce((sum, chapter) => sum + workOf(chapter), 0);
    let given = 0;
    flexible.forEach((chapter) => {
      const share = Math.max(1, Math.floor((workOf(chapter) / Math.max(1, work)) * left));
      alloc.set(chapter.id, share);
      given += share;
    });
    // Hand out the remainder to the biggest chapters first.
    let spare = left - given;
    const byWork = [...flexible].sort((a, b) => workOf(b) - workOf(a));
    let index = 0;
    while (spare > 0 && byWork.length > 0) {
      const chapter = byWork[index % byWork.length]!;
      alloc.set(chapter.id, (alloc.get(chapter.id) ?? 0) + 1);
      spare -= 1;
      index += 1;
    }
    fixedTotal = 0;
  }

  const blocks: RoadmapBlock[] = [];
  const sessions: PlannedSession[] = [];
  let cursor = 0;
  for (const chapter of ordered) {
    const count = alloc.get(chapter.id) ?? 1;
    // When squeezed, chapters may share the last days rather than fall off the plan.
    const from = Math.min(cursor, learning.length - 1);
    const to = Math.min(from + count, learning.length);
    const blockDays = learning.slice(from, Math.max(from + 1, to));
    cursor = from + count;
    blocks.push({ chapterId: chapter.id, title: chapter.title, subject: chapter.subject, from: blockDays[0]!, to: blockDays[blockDays.length - 1]!, days: blockDays.length });
    sessions.push(
      ...spreadTopics({
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        topics: chapter.topics,
        days: blockDays,
        focusMinutes: input.focusMinutes,
        placeholder: chapter.topics.length === 0,
      }),
    );
  }
  // Revision days: one chapter test each, spread round-robin.
  ordered.forEach((chapter, index) => {
    const date = revisionDays[index % Math.max(1, revisionDays.length)];
    if (!date) return;
    sessions.push({ chapterId: chapter.id, conceptId: null, activity: "practice_exam", title: `Chapter test · ${chapter.title}`, durationMin: WEEK_TEST_MINUTES, date, sortOrder: 0 });
  });
  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date) || a.sortOrder - b.sortOrder).map((session, index) => ({ ...session, sortOrder: index }));
  return { blocks, revisionDays, sessions: sorted, studyDays: days.length, tight };
}
