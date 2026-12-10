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
import { DhiMark, SolidRing } from "@/components/app/marks";
import { useSource } from "@/components/app/source";

type Me = {
  user: { name: string; tier: string };
  energy: { remaining: number; limit: number };
  proAnswers: { remaining: number; limit: number };
  xp: number;
  level: number;
  streak: number;
  auth: "demo" | "better-auth";
};

type Course = { id: string; title: string; examTrack: string; subject: string; examLabel: string; solid: number; topicCount: number };

export function HomeScreen() {
  const [me, setMe] = useState<Me | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  useEffect(() => {
    void api<Me>("/api/v1/me").then(setMe).catch(() => undefined);
    void api<Course[]>("/api/v1/courses").then(setCourses).catch(() => undefined);
  }, []);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <div className="flex items-center gap-3">
        <DhiMark className="size-12" />
        <div>
          <h1 className="font-serif text-3xl tracking-tight">Hi {me?.user.name ?? "there"}</h1>
          <p className="text-sm text-white/55">Level {me?.level ?? "–"} · {me?.xp ?? 0} XP · 🔥 {me?.streak ?? 0}</p>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {courses.map((course) => (
          <Link key={course.id} href={`/app/courses/${course.id}`} className="rounded-3xl border border-white/10 bg-[#1c1c1c] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[#f5c518]">{course.examTrack}</p>
            <h2 className="mt-1 font-extrabold">{course.title}</h2>
            <p className="mt-1 text-sm text-white/55">{course.solid}% solid · {course.topicCount} topics · {course.examLabel}</p>
          </Link>
        ))}
        <Link href="/app/upload" className="flex min-h-28 items-center justify-center rounded-3xl border border-dashed border-white/15 p-4 text-sm font-bold text-white/70">
          Upload a PDF
        </Link>
      </div>
    </div>
  );
}

export function CourseList() {
  const [courses, setCourses] = useState<Course[]>([]);
  useEffect(() => {
    void api<Course[]>("/api/v1/courses").then(setCourses).catch(() => undefined);
  }, []);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="font-serif text-3xl">Courses</h1>
      <ul className="mt-4 space-y-2">
        {courses.map((course) => (
          <li key={course.id}>
            <Link href={`/app/courses/${course.id}`} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#1c1c1c] px-3 py-3">
              <SolidRing value={course.solid} size={48} />
              <span className="min-w-0">
                <span className="block truncate font-extrabold">{course.title}</span>
                <span className="text-xs text-white/50">{course.subject} · {course.examLabel}</span>
              </span>
            </Link>
          </li>
        ))}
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
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="font-serif text-3xl">Practice exams</h1>
      <ul className="mt-4 space-y-2">
        {courses.map((course) => (
          <li key={course.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#1c1c1c] px-4 py-3">
            <span className="min-w-0">
              <span className="block truncate font-extrabold">{course.title}</span>
              <span className="text-xs text-white/50">Whole course</span>
            </span>
            <Link href={`/app/courses/${course.id}/exam`} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-black">Start</Link>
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
  const [feedback, setFeedback] = useState<{ correct: boolean; explanation: string; page: number | null; documentId: string | null; documentTitle: string | null } | null>(null);
  const [score, setScore] = useState(0);
  const [attemptId] = useState(() => crypto.randomUUID());

  useEffect(() => {
    void api<{ questions: ExamQuestion[] }>(`/api/v1/courses/${courseId}/exam`).then((row) => setQuestions(row.questions)).catch(() => undefined);
  }, [courseId]);

  const question = questions[index];

  async function choose(choice: number | "unknown") {
    if (!question || feedback) return;
    const result = await api<{ correct: boolean; explanation: string; page: number | null; documentId: string | null; documentTitle: string | null }>(`/api/v1/courses/${courseId}/exam/answer`, {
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
        <h1 className="font-serif text-4xl">Exam complete</h1>
        <p className="mt-2 text-white/60">{score} of {questions.length} correct</p>
        <button
          type="button"
          className="mt-6 h-11 rounded-full bg-white px-5 text-sm font-extrabold text-black"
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

  if (!question) return <p className="p-6 text-sm text-white/50">Building the paper…</p>;

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col px-4 py-4">
      <p className="text-xs font-bold text-white/45">{index + 1} of {questions.length} · {question.conceptTitle}</p>
      <h1 className="mt-3 text-xl font-extrabold">{question.prompt}</h1>
      <ul className="mt-4 space-y-2">
        {question.choices.map((choice, choiceIndex) => (
          <li key={choice}>
            <button type="button" disabled={Boolean(feedback)} className="w-full rounded-2xl border border-white/10 bg-[#1c1c1c] px-4 py-3 text-left text-sm font-semibold" onClick={() => void choose(choiceIndex)}>{choice}</button>
          </li>
        ))}
      </ul>
      <button type="button" className="mt-3 self-start text-sm font-bold text-white/55 underline" disabled={Boolean(feedback)} onClick={() => void choose("unknown")}>I don&apos;t know</button>
      {feedback ? (
        <div className={`mt-auto rounded-3xl p-4 ${feedback.correct ? "bg-[#143024]" : "bg-[#3a1616]"}`}>
          <p className="text-sm">{feedback.explanation}</p>
          {feedback.documentId && feedback.page ? (
            <button type="button" className="mt-2 text-xs font-bold text-[#f0a020]" onClick={() => openSource({ documentId: feedback.documentId!, page: feedback.page! })}>
              {feedback.documentTitle} · p. {feedback.page}
            </button>
          ) : null}
          <button type="button" className="mt-4 h-10 rounded-full bg-white px-4 text-sm font-extrabold text-black" onClick={() => { setFeedback(null); setIndex((value) => value + 1); }}>Continue</button>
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
    <div className="mx-auto w-full max-w-xl px-4 py-6">
      <h1 className="font-serif text-3xl">Videos</h1>
      <p className="mt-2 text-sm text-white/55">One free preview a month on the free plan. Full lessons are still on the way.</p>
      <article className="mt-5 rounded-3xl border border-white/10 bg-[#1c1c1c] p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-[#f5c518]">{video?.remaining ?? "–"} of {video?.limit ?? 1} left this month</p>
        <h2 className="mt-2 text-xl font-extrabold">{video?.title ?? "Preview"}</h2>
        <p className="mt-3 text-sm leading-relaxed text-white/70">{video?.preview}</p>
        <button
          type="button"
          className="mt-4 h-11 rounded-full bg-white px-4 text-sm font-extrabold text-black disabled:opacity-50"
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
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-6">
      <p className="text-xs font-bold uppercase tracking-wide text-[#cd7f32]">Bronze League</p>
      <h1 className="mt-1 font-serif text-3xl">Leaderboard</h1>
      <p className="mt-1 text-sm text-white/55">{board?.resetLabel ?? "This week"} · top 3 are moving up</p>
      <ul className="mt-5 space-y-2">
        {(board?.rows ?? []).map((row) => (
          <li key={row.id} data-testid="leaderboard-row" className={`flex items-center gap-3 rounded-2xl px-3 py-3 ${row.you ? "bg-[#2a2414]" : "bg-[#1c1c1c]"}`}>
            <span className="w-6 text-sm font-extrabold text-white/50">{row.rank}</span>
            <span className="grid size-9 place-items-center rounded-full bg-[#cd7f32] text-sm font-extrabold text-black" aria-hidden>{row.name.slice(0, 1)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-extrabold">{row.name}{row.you ? " · you" : ""}</span>
              <span className="text-xs text-white/50">Level {row.level} · 🔥 {row.streak}</span>
            </span>
            <span className="text-right">
              <span className="block text-sm font-extrabold">{row.xp} XP</span>
              {row.promotion ? <span className="text-[11px] font-bold text-[#3ddc84]">Moving up</span> : null}
            </span>
          </li>
        ))}
      </ul>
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
      const created = await api<{ courseId: string }>("/api/v1/documents/upload", { method: "POST", body });
      announce("PDF added to a new course");
      router.push(`/app/courses/${created.courseId}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Upload failed");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-6">
      <h1 className="font-serif text-3xl">Upload a PDF</h1>
      <p className="mt-2 text-sm text-white/55">Dhi reads it page by page and builds topics from the text. Energy is not spent on an upload.</p>
      <form className="mt-5 space-y-4" onSubmit={(event) => void submit(event)}>
        <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed border-white/20 bg-[#1c1c1c] px-4 text-center">
          <span className="font-extrabold">{file ? file.name : "Drop a PDF here"}</span>
          <span className="mt-1 text-xs text-white/45">or click to browse</span>
          <input className="sr-only" type="file" accept="application/pdf,.pdf" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        </label>
        <label className="block text-xs font-bold text-white/50">Exam
          <select className="mt-1 w-full rounded-xl bg-black/40 px-3 py-2 text-sm uppercase" value={track} onChange={(event) => setTrack(event.target.value as (typeof TRACKS)[number])}>
            {TRACKS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="block text-xs font-bold text-white/50">Exam date
          <input className="mt-1 w-full rounded-xl bg-black/40 px-3 py-2 text-sm" type="date" value={examDate} onChange={(event) => setExamDate(event.target.value)} required />
        </label>
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        <button type="submit" disabled={busy} className="h-11 w-full rounded-full bg-[#f5c518] text-sm font-extrabold text-black disabled:opacity-60">{busy ? "Reading the PDF…" : "Create course"}</button>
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
      <DhiMark className="size-14" />
      <h1 className="mt-4 font-serif text-4xl tracking-tight">Sign in to DHIRISE</h1>
      <p className="mt-2 text-sm text-white/60">Dhi is ready either way. With no keys configured, you continue as the local demo student.</p>
      {me ? (
        <Link href="/app" className="mt-6 flex h-12 items-center justify-center rounded-full bg-white text-sm font-extrabold text-black">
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
          <input className="w-full rounded-xl bg-black/40 px-3 py-2 text-sm" type="email" required placeholder="Email" value={email} onChange={(event) => setEmail(event.target.value)} />
          {sent ? <input className="w-full rounded-xl bg-black/40 px-3 py-2 text-sm" inputMode="numeric" placeholder="Code" value={otp} onChange={(event) => setOtp(event.target.value)} /> : null}
          <button type="submit" className="h-11 w-full rounded-full bg-[#f5c518] text-sm font-extrabold text-black">{sent ? "Verify" : "Email me a code"}</button>
          {message ? <p className="text-xs text-white/55">{message}</p> : null}
        </form>
      ) : (
        <p className="mt-4 text-xs text-white/40">Email OTP and Google turn on when DATABASE_URL, BETTER_AUTH_SECRET, and BETTER_AUTH_URL are set.</p>
      )}
    </main>
  );
}
