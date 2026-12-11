/**
 * The rest of the workspace: home, course list, exams, videos, league,
 * upload, and the local sign-in screen.
 *
 * Each screen reads `/api/v1` and renders. None of them import the database.
 */
"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { announce, api, refreshShell } from "@/components/app/api";
import { DhiMark, Icon, SolidRing } from "@/components/app/marks";
import { levelFromXp } from "@/lib/level";
import { useSource } from "@/components/app/source";
import { ReportQuestion } from "@/components/app/report";

type Me = {
  user: { name: string; tier: string };
  energy: { remaining: number; limit: number };
  proAnswers: { remaining: number; limit: number };
  xp: number;
  level: number;
  streak: number;
  auth: "demo" | "better-auth";
};

type Course = { id: string; title: string; examTrack: string; subject: string; classLevel?: string | null; examDate?: string; examLabel: string; solid: number; topicCount: number };

type Mission = { courseId: string; courseTitle: string; examLabel: string; daysToExam: number; topic: { id: string; title: string; solid: number } | null };

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function HomeScreen() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [mission, setMission] = useState<Mission | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api<Me>("/api/v1/me").then(setMe).catch(() => undefined);
    void api<Course[]>("/api/v1/courses")
      .then(async (rows) => {
        setCourses(rows);
        const soonest = [...rows].sort((a, b) => (a.examDate ?? "9999").localeCompare(b.examDate ?? "9999"))[0];
        if (!soonest) return;
        const map = await api<{ course: { daysToExam: number }; weakest: Mission["topic"] }>(`/api/v1/courses/${soonest.id}/map`);
        setMission({ courseId: soonest.id, courseTitle: soonest.title, examLabel: soonest.examLabel, daysToExam: map.course.daysToExam, topic: map.weakest });
      })
      .catch(() => setCourses([]));
  }, []);

  async function open(stage: "cards" | "chat", prompt?: string) {
    if (!mission?.topic || busy) return;
    setBusy(true);
    try {
      const opened = await api<{ sessionId: string }>("/api/v1/dhi/sessions", { method: "POST", body: JSON.stringify({ conceptId: mission.topic.id, stage }) });
      router.push(`/app/courses/${mission.courseId}/session/${opened.sessionId}${prompt ? `?q=${encodeURIComponent(prompt)}` : ""}`);
    } catch {
      setBusy(false);
    }
  }

  const level = levelFromXp(me?.xp ?? 0);
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-10 pt-2 sm:px-8">
      <header className="rise-in">
        <p className="text-[15px] font-bold text-fg-3">{today}</p>
        <h1 className="mt-1 text-[30px] font-black tracking-tight sm:text-[34px]">
          {greeting()}, {me?.user.name ?? "there"}
        </h1>
      </header>

      {courses && courses.length === 0 ? (
        <section className="rise-in flex flex-col items-start gap-4 rounded-[28px] bg-sun p-7 sm:p-9">
          <span className="rounded-full bg-fg px-3 py-1.5 text-xs font-black tracking-wide text-sun">STEP 1</span>
          <h2 className="max-w-xl text-[28px] font-black leading-tight">Upload your first chapter and Dhi builds your course.</h2>
          <p className="max-w-lg text-base text-[#3a3320]">Any text PDF works: NCERT, school notes or coaching material.</p>
          <Link href="/app/upload" className="press mt-1 inline-flex items-center gap-2 rounded-2xl bg-fg px-7 py-4 text-base font-black text-white shadow-[0_4px_0_#000]">
            <Icon name="upload" className="size-5" /> Upload a PDF
          </Link>
        </section>
      ) : (
        <section aria-label="Today's mission" className="rise-in relative overflow-hidden rounded-[28px] bg-sun p-7 sm:p-9">
          <div className="relative z-10 max-w-xl">
            <span className="inline-block rounded-full bg-fg px-3 py-1.5 text-xs font-black tracking-wide text-sun">TODAY&apos;S MISSION</span>
            <h2 className="mt-4 text-[26px] font-black leading-tight sm:text-[30px]">
              {mission?.topic ? mission.topic.title : mission ? "Revise and keep it fresh" : "Loading your mission…"}
            </h2>
            <p className="mt-2 text-base leading-relaxed text-[#3a3320]">
              {mission?.topic
                ? `${mission.topic.solid === 0 ? "Not started yet" : `${mission.topic.solid}% solid`} · your weakest topic before the exam. Warm up, then learn it with Dhi.`
                : "Pick a topic from your course to keep your streak going."}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                disabled={!mission?.topic || busy}
                className="press inline-flex items-center gap-2.5 rounded-2xl bg-fg px-7 py-4 text-base font-black text-white shadow-[0_4px_0_#000] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
                onClick={() => void open("cards")}
              >
                <Icon name="play" className="size-4" /> {busy ? "Opening…" : "Start mission"}
              </button>
              {mission ? <span className="text-sm font-extrabold text-[#3a3320]">{mission.courseTitle}</span> : null}
            </div>
          </div>
          <DhiMark className="absolute -bottom-6 -right-6 hidden size-56 rotate-[-8deg] opacity-95 sm:block" />
        </section>
      )}

      <section aria-label="Progress" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="rise-in rounded-3xl border border-hairline bg-surface p-5" style={{ animationDelay: "60ms" }}>
          <p className="flex items-center gap-2 text-sm font-extrabold text-fg-3"><Icon name="flame" className="size-4 text-[#ff7a1a]" /> Streak</p>
          <p className="mt-2 text-[34px] font-black leading-none">{me?.streak ?? 0}<span className="ml-1.5 text-base font-extrabold text-fg-3">day{me?.streak === 1 ? "" : "s"}</span></p>
          <p className="mt-2 text-sm text-fg-2">Study today to keep it going.</p>
        </div>
        <div className="rise-in rounded-3xl border border-hairline bg-surface p-5" style={{ animationDelay: "120ms" }}>
          <p className="text-sm font-extrabold text-fg-3">Next exam</p>
          <p className="mt-2 text-[34px] font-black leading-none">{mission ? mission.daysToExam : "–"}<span className="ml-1.5 text-base font-extrabold text-fg-3">days left</span></p>
          <p className="mt-2 truncate text-sm text-fg-2">{mission?.courseTitle ?? "Add a course to set an exam date"}</p>
        </div>
        <div className="rise-in col-span-2 flex items-center gap-4 rounded-3xl border border-hairline bg-surface p-5 sm:col-span-1" style={{ animationDelay: "180ms" }}>
          <SolidRing value={Math.round((level.intoLevel / level.need) * 100)} size={64} />
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-fg-3">Level {me?.level ?? level.level}</p>
            <p className="mt-0.5 text-[17px] font-black">{me?.xp ?? 0} XP</p>
            <p className="text-sm text-fg-2">{level.need - level.intoLevel} XP to level {level.level + 1}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="courses-title" className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 id="courses-title" className="text-xl font-black">Your courses</h2>
          <Link href="/app/courses" className="text-sm font-black text-indigo">See all</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {(courses ?? []).map((course) => (
            <Link key={course.id} href={`/app/courses/${course.id}`} className="group rounded-3xl border border-hairline bg-surface p-5 transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(30,31,51,0.08)]">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-mint-soft px-2.5 py-1 text-xs font-black uppercase tracking-wide text-mint-ink">{course.examTrack}</span>
                <span className="text-sm font-bold text-fg-3">{course.topicCount} topics</span>
              </div>
              <h3 className="mt-3 text-lg font-black group-hover:text-indigo">{course.title}</h3>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-chip">
                <div className="bar-fill h-full rounded-full bg-mint" style={{ width: `${course.solid}%` }} />
              </div>
              <p className="mt-2 text-sm text-fg-2"><b>{course.solid}% solid</b> · {course.examLabel}</p>
            </Link>
          ))}
          <Link href="/app/upload" className="flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-hairline-strong p-5 text-center transition-colors hover:border-indigo hover:bg-indigo-soft">
            <span className="grid size-12 place-items-center rounded-2xl bg-indigo-soft text-indigo"><Icon name="plus" /></span>
            <span className="text-base font-black">Add a chapter or notes</span>
            <span className="text-sm text-fg-2">Upload a PDF. Dhi builds the course.</span>
          </Link>
        </div>
      </section>

      {mission?.topic ? (
        <form
          className="flex items-center gap-3 rounded-3xl border border-hairline bg-surface p-2.5 pl-5 shadow-[0_8px_24px_rgba(30,31,51,0.06)]"
          onSubmit={(event) => {
            event.preventDefault();
            const text = draft.trim();
            if (text) void open("chat", text);
          }}
        >
          <DhiMark className="size-8 shrink-0" />
          <label htmlFor="home-ask" className="sr-only">Ask Dhi</label>
          <input
            id="home-ask"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask Dhi anything from your notes…"
            className="min-w-0 flex-1 bg-transparent py-3 text-[15px] font-semibold outline-none placeholder:text-fg-3"
          />
          <button type="submit" aria-label="Ask Dhi" disabled={!draft.trim() || busy} className="press grid size-12 place-items-center rounded-2xl bg-sun text-fg transition-opacity disabled:opacity-40">
            <Icon name="arrow" />
          </button>
        </form>
      ) : null}
    </div>
  );
}

export function CourseList() {
  const [courses, setCourses] = useState<Course[] | null>(null);
  useEffect(() => {
    void api<Course[]>("/api/v1/courses").then(setCourses).catch(() => setCourses([]));
  }, []);
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-10 pt-2 sm:px-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[30px] font-black tracking-tight">Courses</h1>
        <Link href="/app/upload" className="press inline-flex h-11 items-center gap-1.5 rounded-2xl bg-fg px-4 text-sm font-black text-white"><Icon name="plus" className="size-4" /> New course</Link>
      </div>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {(courses ?? []).map((course) => (
          <li key={course.id}>
            <Link href={`/app/courses/${course.id}`} className="group flex items-center gap-4 rounded-3xl border border-hairline bg-surface p-5 transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(30,31,51,0.08)]">
              <SolidRing value={course.solid} size={60} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-black group-hover:text-indigo">{course.title}</span>
                <span className="mt-0.5 block text-sm font-bold text-fg-3">{course.topicCount} topics · {course.examLabel}</span>
              </span>
              <Icon name="arrow" className="size-5 shrink-0 text-fg-3" />
            </Link>
          </li>
        ))}
        <li>
          <Link href="/app/upload" className="flex h-full min-h-[100px] items-center gap-4 rounded-3xl border-2 border-dashed border-hairline-strong p-5 transition-colors hover:border-indigo hover:bg-indigo-soft">
            <span className="grid size-[60px] shrink-0 place-items-center rounded-2xl bg-indigo-soft text-indigo"><Icon name="upload" className="size-6" /></span>
            <span>
              <span className="block text-[17px] font-black">Add a chapter</span>
              <span className="text-sm font-bold text-fg-3">Upload a PDF to start a course</span>
            </span>
          </Link>
        </li>
      </ul>
    </div>
  );
}

export function ExamList() {
  const [courses, setCourses] = useState<Course[]>([]);
  useEffect(() => {
    void api<Course[]>("/api/v1/courses").then(setCourses).catch(() => undefined);
  }, []);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-10 pt-2 sm:px-8">
      <h1 className="text-[30px] font-black tracking-tight">Practice exams</h1>
      <p className="mt-1.5 text-[15px] text-fg-2">Full mock papers from your own material, graded instantly with page references.</p>
      <ul className="mt-6 space-y-3">
        {courses.map((course) => (
          <li key={course.id} className="flex flex-wrap items-center gap-4 rounded-3xl border border-hairline bg-surface p-5">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-clay-soft text-clay-ink"><Icon name="check" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[17px] font-black">{course.title}</span>
              <span className="text-sm font-bold text-fg-3">{course.topicCount} topics · {course.examLabel}</span>
            </span>
            <Link href={`/app/courses/${course.id}/exam`} className="press inline-flex h-11 shrink-0 items-center rounded-2xl bg-fg px-5 text-sm font-black text-white transition-colors hover:bg-indigo">Start exam</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

type ExamQuestion = { id: string; prompt: string; choices: string[]; conceptTitle: string };

export function ExamRunner({ courseId }: { courseId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const openSource = useSource();
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; explanation: string; mixUp?: string | null; page: number | null; documentId: string | null; documentTitle: string | null } | null>(null);
  const [score, setScore] = useState(0);
  const [attemptId] = useState(() => crypto.randomUUID());

  useEffect(() => {
    void api<{ questions: ExamQuestion[] }>(`/api/v1/courses/${courseId}/exam`).then((row) => setQuestions(row.questions)).catch(() => undefined);
  }, [courseId]);

  const question = questions[index];

  async function choose(choice: number | "unknown") {
    if (!question || feedback) return;
    const result = await api<{ correct: boolean; explanation: string; mixUp?: string | null; page: number | null; documentId: string | null; documentTitle: string | null }>(`/api/v1/courses/${courseId}/exam/answer`, {
      method: "POST",
      body: JSON.stringify({ questionId: question.id, choice, attemptId }),
    });
    setFeedback(result);
    if (result.correct) setScore((value) => value + 1);
    refreshShell();
  }

  if (questions.length > 0 && !question) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 text-center">
        <SolidRing value={Math.round((score / questions.length) * 100)} size={120} />
        <h1 className="mt-5 text-[32px] font-black tracking-tight">Exam complete</h1>
        <p className="mt-2 text-lg font-bold text-fg-2">{score} of {questions.length} correct</p>
        <button
          type="button"
          className="press mt-6 h-12 rounded-2xl bg-fg px-6 text-sm font-black text-white"
          onClick={() => {
            const task = params.get("task");
            if (!task) {
              router.push(`/app/courses/${courseId}`);
              return;
            }
            void api(`/api/v1/dhi/artifacts/${task}/plan-session-done`, { method: "POST" }).then(() => router.push(`/app/courses/${courseId}/plan`));
          }}
        >
          Back to the plan
        </button>
      </div>
    );
  }

  if (!question) return <p className="p-6 text-sm font-bold text-fg-3">Building your paper…</p>;

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col px-4 pb-10 pt-2">
      <div className="flex items-center gap-3">
        <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-hairline"><div className="h-full rounded-full bg-mint transition-all duration-500" style={{ width: `${(index / questions.length) * 100}%` }} /></div>
        <span className="text-sm font-black text-fg-3">{index + 1}/{questions.length}</span>
      </div>
      <p className="mt-8 inline-flex w-fit rounded-full bg-sun-soft px-3 py-1.5 text-xs font-black uppercase tracking-wide text-amber-ink">{question.conceptTitle}</p>
      <h1 key={question.id} className="msg-in mt-3 text-[24px] font-black leading-snug">{question.prompt}</h1>
      <ul className="mt-6 space-y-3">
        {question.choices.map((choice, choiceIndex) => (
          <li key={choice}>
            <button type="button" disabled={Boolean(feedback)} className="group flex w-full items-start gap-4 rounded-2xl border-2 border-hairline bg-surface px-5 py-4 text-left text-base font-bold transition-all hover:-translate-y-0.5 hover:border-indigo disabled:hover:translate-y-0 disabled:hover:border-hairline" onClick={() => void choose(choiceIndex)}>
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-chip text-sm font-black text-fg-2 group-hover:bg-indigo-soft group-hover:text-indigo">{String.fromCharCode(65 + choiceIndex)}</span>
              <span className="min-w-0 break-words pt-0.5">{choice}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex min-h-8 items-center justify-between gap-3">
        <button type="button" className="text-sm font-black text-fg-3 underline-offset-4 hover:text-fg hover:underline disabled:opacity-40" disabled={Boolean(feedback)} onClick={() => void choose("unknown")}>I don&apos;t know yet</button>
        <ReportQuestion key={question.id} questionId={question.id} />
      </div>
      {feedback ? (
        <div className={`msg-in mt-6 rounded-3xl p-5 ${feedback.correct ? "bg-mint-soft" : "bg-clay-soft"}`}>
          <p className={`text-lg font-black ${feedback.correct ? "text-mint-ink" : "text-clay-ink"}`}>{feedback.correct ? "Correct!" : "Not quite. Here's the idea:"}</p>
          <p className="mt-1.5 text-[15px] leading-relaxed text-fg-2">{feedback.explanation}</p>
          {feedback.mixUp ? (
            <p className="mt-3 rounded-2xl bg-surface px-4 py-3 text-sm leading-relaxed text-fg-2">
              <span className="font-black text-clay-ink">Common mix-up: </span>
              {feedback.mixUp}
            </p>
          ) : null}
          {feedback.documentId && feedback.page ? (
            <button type="button" className="mt-3 rounded-full bg-surface px-3.5 py-2 text-[13px] font-black" onClick={() => openSource({ documentId: feedback.documentId!, page: feedback.page! })}>
              {feedback.documentTitle} · p. {feedback.page}
            </button>
          ) : null}
          <button type="button" className="press mt-4 block h-12 rounded-2xl bg-fg px-6 text-sm font-black text-white" onClick={() => { setFeedback(null); setIndex((value) => value + 1); }}>Continue</button>
        </div>
      ) : null}
    </div>
  );
}

export function VideoScreen() {
  const [video, setVideo] = useState<{ title: string; remaining: number; limit: number; preview: string } | null>(null);
  useEffect(() => {
    void api<NonNullable<typeof video>>("/api/v1/videos").then(setVideo).catch(() => undefined);
  }, []);
  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-10 pt-2 sm:px-8">
      <h1 className="text-[30px] font-black tracking-tight">Videos</h1>
      <p className="mt-2 text-sm text-fg-3">One free preview a month on the free plan. Full lessons are still on the way.</p>
      <article className="mt-5 rounded-[28px] border border-hairline bg-surface p-6">
        <p className="text-xs font-bold uppercase tracking-wide text-amber-ink">{video?.remaining ?? "–"} of {video?.limit ?? 1} left this month</p>
        <h2 className="mt-2 text-xl font-extrabold">{video?.title ?? "Preview"}</h2>
        <p className="mt-3 text-sm leading-relaxed text-fg-2">{video?.preview}</p>
        <button
          type="button"
          className="press mt-5 h-12 rounded-2xl bg-fg px-6 text-sm font-black text-white disabled:opacity-50"
          disabled={!video || video.remaining <= 0}
          onClick={() => {
            void api("/api/v1/videos", { method: "POST" }).then((row) => {
              setVideo(row as NonNullable<typeof video>);
              announce("Preview marked");
            }).catch((reason: Error) => announce(reason.message));
          }}
        >
          Watch the free preview
        </button>
      </article>
    </div>
  );
}

type Board = { league: string; resetLabel: string; rows: { id: string; name: string; xp: number; streak: number; level: number; you: boolean; rank: number; promotion: boolean }[] };

export function Leaderboard() {
  const [board, setBoard] = useState<Board | null>(null);
  useEffect(() => {
    void api<Board>("/api/v1/leaderboard").then(setBoard).catch(() => undefined);
  }, []);
  const rows = board?.rows ?? [];
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-10 pt-2 sm:px-8">
      <section className="rounded-[28px] bg-fg p-7 text-white">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-black uppercase tracking-wide text-[#f0b07a]">
          <Icon name="trophy" className="size-4" /> {board?.league ?? "Bronze"} league
        </span>
        <h1 className="mt-4 text-[30px] font-black tracking-tight">This week&apos;s league</h1>
        <p className="mt-1 text-[15px] font-semibold text-white/75">{board?.resetLabel ?? "Resets Monday"} · top 3 move up</p>
      </section>
      <ol className="mt-5 space-y-2.5">
        {rows.map((row, index) => (
          <li
            key={row.id}
            data-testid="leaderboard-row"
            className={`rise-in flex items-center gap-4 rounded-3xl px-4 py-3.5 ${row.you ? "border-2 border-sun bg-sun-soft" : "border border-hairline bg-surface"}`}
            style={{ animationDelay: `${index * 40}ms` }}
          >
            <span className={`grid size-8 place-items-center rounded-xl text-sm font-black ${row.rank <= 3 ? "bg-sun text-fg" : "text-fg-3"}`}>{row.rank}</span>
            <span className={`grid size-10 place-items-center rounded-full text-sm font-black ${row.you ? "bg-indigo text-white" : "bg-chip text-fg-2"}`} aria-hidden>{row.name.slice(0, 1)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-black">{row.name}{row.you ? " (you)" : ""}</span>
              <span className="flex items-center gap-1 text-sm font-bold text-fg-3">Level {row.level} · <Icon name="flame" className="size-3.5 text-[#ff7a1a]" /> {row.streak}</span>
            </span>
            <span className="text-right">
              <span className="block font-black">{row.xp} XP</span>
              {row.promotion ? <span className="text-xs font-black text-mint-ink">Moving up</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const TRACKS = ["neet", "jee", "cbse", "icse", "upsc", "university"] as const;

function defaultExamDate() {
  const date = new Date();
  date.setDate(date.getDate() + 30);
  return date.toISOString().slice(0, 10);
}

export function UploadScreen() {
  const router = useRouter();
  const [track, setTrack] = useState<(typeof TRACKS)[number]>("neet");
  const [examDate, setExamDate] = useState(defaultExamDate);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!file) {
      setError("Choose a PDF.");
      return;
    }
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.set("file", file);
    body.set("examTrack", track);
    body.set("examDate", examDate);
    try {
      const created = await api<{ courseId: string; conceptCount: number; ocrPages: number }>("/api/v1/documents/upload", { method: "POST", body });
      announce(created.ocrPages > 0 ? `Read ${created.ocrPages} handwritten or scanned pages · ${created.conceptCount} topics` : `Course ready · ${created.conceptCount} topics`);
      router.push(`/app/courses/${created.courseId}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Upload failed");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-10 pt-2 sm:px-8">
      <h1 className="text-[30px] font-black tracking-tight">New course from a PDF</h1>
      <p className="mt-1.5 text-[15px] text-fg-2">Dhi reads every page, even handwriting, finds the topics and writes exam-style questions. Uploading is free.</p>
      <form className="mt-6 space-y-5" onSubmit={(event) => void submit(event)}>
        <label className={`flex min-h-48 cursor-pointer flex-col items-center justify-center gap-2 rounded-[28px] border-2 border-dashed px-6 text-center transition-colors ${file ? "border-mint bg-mint-soft" : "border-hairline-strong bg-surface hover:border-indigo hover:bg-indigo-soft"}`}>
          <span className={`grid size-14 place-items-center rounded-2xl ${file ? "bg-mint text-white" : "bg-indigo-soft text-indigo"}`}>
            <Icon name={file ? "tick" : "upload"} className="size-6" />
          </span>
          <span className="text-[17px] font-black">{file ? file.name : "Choose a PDF"}</span>
          <span className="text-sm font-bold text-fg-3">{file ? "Tap to change" : "Typed or handwritten notes, NCERT chapters, coaching modules · up to 12 MB"}</span>
          <input className="sr-only" type="file" accept="application/pdf,.pdf" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        </label>
        <fieldset>
          <legend className="text-sm font-black">Which exam?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {TRACKS.map((item) => (
              <button key={item} type="button" aria-pressed={track === item} className={`rounded-2xl px-4 py-2.5 text-sm font-black uppercase transition-colors ${track === item ? "bg-fg text-white" : "bg-surface text-fg-2 ring-1 ring-hairline hover:ring-hairline-strong"}`} onClick={() => setTrack(item)}>
                {item}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm font-black">Exam date
          <input className="mt-2 w-full rounded-2xl border border-hairline bg-surface px-4 py-3 text-[15px] font-bold outline-none focus:border-indigo" type="date" value={examDate} onChange={(event) => setExamDate(event.target.value)} required />
        </label>
        {error ? <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-bold text-danger">{error}</p> : null}
        <button type="submit" disabled={busy || !file} className="press h-14 w-full rounded-2xl bg-sun text-base font-black text-fg shadow-[0_4px_0_var(--color-sun-deep)] disabled:opacity-50">
          {busy ? "Dhi is reading your PDF… big or handwritten files take up to 2 minutes" : "Create my course"}
        </button>
      </form>
    </div>
  );
}

export function LoginScreen() {
  const router = useRouter();
  const [health, setHealth] = useState<{ auth: string } | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void api<{ auth: string }>("/api/v1/health").then(setHealth).catch(() => undefined);
    void api<Me>("/api/v1/me").then(setMe).catch(() => undefined);
  }, []);

  return (
    <main id="main" className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4">
      <div className="rounded-[32px] border border-hairline bg-surface p-8 shadow-[0_20px_50px_rgba(30,31,51,0.07)]">
      <DhiMark className="size-14" />
      <h1 className="mt-5 text-[30px] font-black tracking-tight">Welcome to DHIRISE</h1>
      <p className="mt-2 text-[15px] text-fg-2">Your study partner Dhi is ready.</p>
      {me ? (
        <Link href="/app" className="press mt-6 flex h-13 items-center justify-center rounded-2xl bg-fg py-4 text-[15px] font-black text-white">
          Continue as {me.user.name}
        </Link>
      ) : null}
      {health?.auth === "better-auth" ? (
        <form
          className="mt-6 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const path = sent ? "/api/auth/sign-in/email-otp" : "/api/auth/email-otp/send-verification-otp";
            const body = sent ? { email, otp } : { email, type: "sign-in" };
            void fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(async (response) => {
              if (!response.ok) {
                setMessage("That code was not accepted.");
                return;
              }
              if (!sent) {
                setSent(true);
                setMessage("Check data/last-otp.txt in local development, or your inbox in production.");
                return;
              }
              router.push("/app");
            });
          }}
        >
          <input className="w-full rounded-2xl border border-hairline bg-canvas px-4 py-3 text-[15px] font-bold outline-none focus:border-indigo" type="email" required placeholder="Email" value={email} onChange={(event) => setEmail(event.target.value)} />
          {sent ? <input className="w-full rounded-2xl border border-hairline bg-canvas px-4 py-3 text-[15px] font-bold tracking-[0.3em] outline-none focus:border-indigo" inputMode="numeric" placeholder="Code" value={otp} onChange={(event) => setOtp(event.target.value)} /> : null}
          <button type="submit" className="press h-13 w-full rounded-2xl bg-sun py-4 text-[15px] font-black text-fg shadow-[0_4px_0_var(--color-sun-deep)]">{sent ? "Verify" : "Email me a code"}</button>
          {message ? <p className="text-xs text-fg-3">{message}</p> : null}
        </form>
      ) : (
        <p className="mt-5 rounded-2xl bg-chip px-4 py-3 text-xs font-bold text-fg-3">Demo mode: email and Google sign-in turn on once the database and auth keys are set.</p>
      )}
      </div>
    </main>
  );
}
