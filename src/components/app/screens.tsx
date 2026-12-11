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
import { useSource } from "@/components/app/source";
import { ReportQuestion } from "@/components/app/report";
import { UploadPanel } from "@/components/app/upload-panel";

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

export function UploadScreen() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-10 pt-2 sm:px-8">
      <h1 className="text-[30px] font-extrabold tracking-tight">New course from your notes</h1>
      <p className="mb-6 mt-1.5 text-[15px] text-fg-2">Dhi reads every page, even handwriting, finds the topics and writes exam-style questions. Uploading is free.</p>
      <UploadPanel />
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
          <button type="submit" className="press h-13 w-full rounded-2xl sun-key py-4 text-[15px] font-black text-fg">{sent ? "Verify" : "Email me a code"}</button>
          {message ? <p className="text-xs text-fg-3">{message}</p> : null}
        </form>
      ) : (
        <p className="mt-5 rounded-2xl bg-chip px-4 py-3 text-xs font-bold text-fg-3">Demo mode: email and Google sign-in turn on once the database and auth keys are set.</p>
      )}
      </div>
    </main>
  );
}
