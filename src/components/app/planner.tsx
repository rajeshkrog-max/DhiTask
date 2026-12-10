/**
 * Study plan wizard and the sequential plan.
 *
 * The wizard is four steps: goal, exam date, daily hours and weekdays, confirm.
 * Confirm calls `POST /api/v1/dhi/course-plan/build` (⚡1) and opens the plan.
 * The plan view unlocks one session at a time. Opening a row calls
 * `POST /api/v1/tasks/:id/open` and follows the href the server returns.
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { announce, api, refreshShell } from "@/components/app/api";
import { addDays, formatDayLabel, kolkataDate } from "@/lib/dates";

const GOALS = [
  { id: "short_quiz", label: "Short quiz", detail: "A tight revision before a class test." },
  { id: "test", label: "Test", detail: "A chapter test with a practice paper." },
  { id: "final_exam", label: "Final exam", detail: "The full paper, weakest topics first." },
  { id: "just_learning", label: "Just learning", detail: "Learn and flashcards, no mock paper." },
] as const;

const HOURS = [
  { label: "1h", minutes: 60 },
  { label: "1.5h", minutes: 90 },
  { label: "2h", minutes: 120 },
  { label: "3h", minutes: 180 },
  { label: "4h", minutes: 240 },
];

const DAYS = [
  { id: 1, label: "Mon" },
  { id: 2, label: "Tue" },
  { id: 3, label: "Wed" },
  { id: 4, label: "Thu" },
  { id: 5, label: "Fri" },
  { id: 6, label: "Sat" },
  { id: 0, label: "Sun" },
];

type Session = {
  id: string;
  title: string;
  activity: string;
  scheduledOn: string;
  durationMin: number;
  status: string;
  locked: boolean;
};

type PlanView = {
  plan: { id: string; title: string; goal: string; examDate: string; percent: number } | null;
  sessions: Session[];
  placementDone: boolean;
};

const ACTIVITY: Record<string, string> = {
  learn: "Learn with Dhi",
  flashcards: "Flashcards",
  quiz: "Quiz",
  practice_exam: "Practice exam",
  exam_day: "Exam day",
};

export function PlanWizard({ initialCourseId }: { initialCourseId?: string }) {
  const router = useRouter();
  const [courses, setCourses] = useState<{ id: string; title: string; examDate: string }[]>([]);
  const [step, setStep] = useState(0);
  const [courseId, setCourseId] = useState(initialCourseId ?? "");
  const [goal, setGoal] = useState<(typeof GOALS)[number]["id"]>("final_exam");
  const [examDate, setExamDate] = useState(addDays(kolkataDate(), 14));
  const [minutes, setMinutes] = useState(60);
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [placementDone, setPlacementDone] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api<{ id: string; title: string; examDate: string }[]>("/api/v1/courses").then((rows) => {
      setCourses(rows);
      setCourseId((current) => current || rows[0]?.id || "");
      if (rows[0] && !initialCourseId) setExamDate(rows[0].examDate);
    });
  }, [initialCourseId]);

  useEffect(() => {
    if (!courseId) return;
    void api<PlanView>(`/api/v1/courses/${courseId}/plan`).then((row) => setPlacementDone(row.placementDone)).catch(() => undefined);
  }, [courseId]);

  function toggleDay(id: number) {
    setDays((current) => (current.includes(id) ? current.filter((day) => day !== id) : [...current, id]));
  }

  async function build() {
    setBusy(true);
    setError(null);
    try {
      await api("/api/v1/dhi/course-plan/build", {
        method: "POST",
        body: JSON.stringify({ courseId, goal, examDate, dailyMinutes: minutes, activeWeekdays: days }),
      });
      announce("Study plan ready");
      refreshShell();
      router.push(`/app/courses/${courseId}/plan`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not build the plan");
      setBusy(false);
    }
  }

  const today = kolkataDate();

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-6">
      <p className="text-xs font-bold uppercase tracking-wide text-white/40">Step {step + 1} of 4</p>
      <h1 className="mt-2 font-serif text-3xl tracking-tight">Study plan</h1>
      {step === 0 ? (
        <fieldset className="mt-6 space-y-2">
          <legend className="mb-2 text-sm font-bold text-white/60">What are you studying toward?</legend>
          {GOALS.map((item) => (
            <label key={item.id} className={`block cursor-pointer rounded-2xl border px-4 py-3 ${goal === item.id ? "border-[#f5c518] bg-[#2a2414]" : "border-white/10"}`}>
              <input className="sr-only" type="radio" name="goal" checked={goal === item.id} onChange={() => setGoal(item.id)} />
              <span className="block font-extrabold">{item.label}</span>
              <span className="text-sm text-white/55">{item.detail}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      {step === 1 ? (
        <div className="mt-6">
          <p className="text-sm font-bold text-white/60">When is the exam?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[7, 14, 30, 60].map((offset) => {
              const value = addDays(today, offset);
              return (
                <button key={offset} type="button" className={`rounded-full px-3 py-1.5 text-sm font-bold ${examDate === value ? "bg-[#f5c518] text-black" : "bg-white/10"}`} onClick={() => setExamDate(value)}>
                  {offset} days
                </button>
              );
            })}
          </div>
          <input className="mt-4 w-full rounded-xl bg-black/40 px-3 py-2" type="date" min={today} value={examDate} onChange={(event) => setExamDate(event.target.value)} />
        </div>
      ) : null}
      {step === 2 ? (
        <div className="mt-6 space-y-4">
          <p className="text-sm font-bold text-white/60">How long can you study?</p>
          <div className="flex flex-wrap gap-2">
            {HOURS.map((item) => (
              <button key={item.minutes} type="button" className={`rounded-full px-3 py-1.5 text-sm font-bold ${minutes === item.minutes ? "bg-[#f5c518] text-black" : "bg-white/10"}`} onClick={() => setMinutes(item.minutes)}>
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((day) => (
              <button key={day.id} type="button" aria-pressed={days.includes(day.id)} className={`rounded-full px-3 py-1.5 text-sm font-bold ${days.includes(day.id) ? "bg-white text-black" : "bg-white/10 text-white/60"}`} onClick={() => toggleDay(day.id)}>
                {day.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {step === 3 ? (
        <div className="mt-6 space-y-3 rounded-3xl border border-white/10 bg-[#1c1c1c] p-4">
          <p className="font-extrabold">{courses.find((course) => course.id === courseId)?.title ?? "Course"}</p>
          <p className="text-sm text-white/65">{GOALS.find((item) => item.id === goal)?.label} · {examDate} · {minutes / 60}h</p>
          {placementDone ? null : (
            <p className="rounded-2xl bg-[#2a2414] px-3 py-2 text-sm text-[#f5c518]">
              Placement check is not done yet. The plan still builds, but the first sessions are sharper after a check.{" "}
              <Link className="underline" href={`/app/courses/${courseId}/probe`}>Take the check</Link>
            </p>
          )}
          <p className="text-sm font-bold">This costs ⚡1</p>
          {courses.length > 1 ? (
            <label className="block text-xs font-bold text-white/50">Course
              <select className="mt-1 w-full rounded-xl bg-black/40 px-3 py-2 text-sm text-white" value={courseId} onChange={(event) => setCourseId(event.target.value)}>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>{course.title}</option>
                ))}
              </select>
            </label>
          ) : null}
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
        </div>
      ) : null}
      <div className="mt-6 flex gap-2">
        {step > 0 ? (
          <button type="button" className="h-11 rounded-full bg-white/10 px-4 text-sm font-bold" onClick={() => setStep((value) => value - 1)}>Back</button>
        ) : (
          <Link href="/app/plans" className="inline-flex h-11 items-center rounded-full bg-white/10 px-4 text-sm font-bold">Cancel</Link>
        )}
        {step < 3 ? (
          <button type="button" className="h-11 flex-1 rounded-full bg-white text-sm font-extrabold text-black disabled:opacity-50" disabled={step === 2 && days.length === 0} onClick={() => setStep((value) => value + 1)}>
            Continue
          </button>
        ) : (
          <button type="button" className="h-11 flex-1 rounded-full bg-[#f5c518] text-sm font-extrabold text-black disabled:opacity-50" disabled={busy || !courseId || days.length === 0} onClick={() => void build()}>
            {busy ? "Building…" : "Build plan · ⚡1"}
          </button>
        )}
      </div>
    </div>
  );
}

export function PlanBoard({ courseId }: { courseId: string }) {
  const router = useRouter();
  const [data, setData] = useState<PlanView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void api<PlanView>(`/api/v1/courses/${courseId}/plan`)
      .then((row) => {
        if (!cancelled) setData(row);
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  async function open(session: Session) {
    if (session.locked || session.activity === "exam_day") return;
    const opened = await api<{ href: string }>(`/api/v1/tasks/${session.id}/open`, { method: "POST" });
    router.push(opened.href);
  }

  if (error) return <p className="p-6 text-sm text-red-300">{error}</p>;
  if (!data) return <p className="p-6 text-sm text-white/50">Loading the plan…</p>;
  if (!data.plan) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10 text-center">
        <h1 className="font-serif text-3xl">No study plan yet</h1>
        <Link href={`/app/plans/new?course=${courseId}`} className="mt-4 inline-flex h-11 items-center rounded-full bg-white px-4 text-sm font-extrabold text-black">Build one</Link>
      </div>
    );
  }

  const groups = new Map<string, Session[]>();
  for (const session of data.sessions) {
    const list = groups.get(session.scheduledOn) ?? [];
    list.push(session);
    groups.set(session.scheduledOn, list);
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <Link href={`/app/courses/${courseId}`} className="text-sm font-bold text-white/50">← Course</Link>
      <h1 className="mt-2 font-serif text-3xl tracking-tight">{data.plan.title}</h1>
      <p className="mt-1 text-sm text-white/55">{data.plan.percent}% done · exam {data.plan.examDate}</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-[#3ddc84]" style={{ width: `${data.plan.percent}%` }} />
      </div>
      <div className="mt-6 space-y-5">
        {[...groups.entries()].map(([day, sessions]) => (
          <section key={day}>
            <h2 className="text-xs font-bold uppercase tracking-wide text-white/40">{formatDayLabel(day)}</h2>
            <ul className="mt-2 space-y-2">
              {sessions.map((session) => (
                <li key={session.id}>
                  <button
                    type="button"
                    data-testid="plan-session"
                    disabled={session.locked || session.activity === "exam_day"}
                    className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-[#1c1c1c] px-3 py-3 text-left disabled:opacity-50"
                    onClick={() => void open(session)}
                  >
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm ${session.status === "done" ? "bg-[#143024] text-[#3ddc84]" : "bg-white/10"}`} aria-hidden>
                      {session.status === "done" ? "✓" : session.locked ? "•" : "○"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-extrabold">{session.title}</span>
                      <span className="text-xs text-white/50">{ACTIVITY[session.activity] ?? session.activity} · {session.durationMin} min</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

export function PlanList() {
  const [plans, setPlans] = useState<{ id: string; courseId: string; courseTitle: string; status: string; percent: number; examDate: string }[]>([]);
  useEffect(() => {
    void api<typeof plans>("/api/v1/plans").then(setPlans).catch(() => undefined);
  }, []);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-serif text-3xl">Study plans</h1>
        <Link href="/app/plans/new" className="rounded-full bg-white px-4 py-2 text-sm font-extrabold text-black">New plan</Link>
      </div>
      <ul className="mt-5 space-y-2">
        {plans.map((plan) => (
          <li key={plan.id}>
            <Link href={`/app/courses/${plan.courseId}/plan`} className="block rounded-2xl border border-white/10 bg-[#1c1c1c] px-4 py-3">
              <span className="font-extrabold">{plan.courseTitle}</span>
              <span className="mt-1 block text-sm text-white/55">{plan.percent}% done · {plan.status} · {plan.examDate}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
