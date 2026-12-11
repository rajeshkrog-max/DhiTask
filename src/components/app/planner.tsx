/**
 * Study plan wizard and the sequential plan.
 *
 * The wizard is four steps: goal, exam date, daily hours and weekdays, confirm.
 * Confirm calls `POST /api/v1/dhi/course-plan/build` (1 energy) and opens the plan.
 * The plan view unlocks one session at a time. Opening a row calls
 * `POST /api/v1/tasks/:id/open` and follows the href the server returns.
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { announce, api, refreshShell } from "@/components/app/api";
import { Icon, SolidRing, type IconName } from "@/components/app/marks";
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
      <p className="text-xs font-bold uppercase tracking-wide text-fg-3">Step {step + 1} of 4</p>
      <h1 className="mt-2 text-[30px] font-black tracking-tight">New study plan</h1>
      <div className="mt-4 flex gap-1.5" aria-label={`Step ${step + 1} of 4`}>
        {[0, 1, 2, 3].map((index) => (
          <span key={index} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${index <= step ? "bg-fg" : "bg-hairline-strong"}`} />
        ))}
      </div>
      {step === 0 ? (
        <fieldset className="mt-6 space-y-2">
          <legend className="mb-3 text-[17px] font-black">What are you studying toward?</legend>
          {GOALS.map((item) => (
            <label key={item.id} className={`block cursor-pointer rounded-3xl border-2 bg-surface px-5 py-4 transition-colors ${goal === item.id ? "border-sun bg-sun-soft" : "border-hairline hover:border-hairline-strong"}`}>
              <input className="sr-only" type="radio" name="goal" checked={goal === item.id} onChange={() => setGoal(item.id)} />
              <span className="block font-extrabold">{item.label}</span>
              <span className="text-sm text-fg-3">{item.detail}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      {step === 1 ? (
        <div className="mt-6">
          <p className="text-[17px] font-black">When is the exam?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[7, 14, 30, 60].map((offset) => {
              const value = addDays(today, offset);
              return (
                <button key={offset} type="button" className={`rounded-2xl px-4 py-2.5 text-sm font-black transition-colors ${examDate === value ? "bg-sun text-fg" : "bg-chip"}`} onClick={() => setExamDate(value)}>
                  {offset} days
                </button>
              );
            })}
          </div>
          <input className="mt-4 w-full rounded-2xl border border-hairline bg-surface px-4 py-3 font-bold" type="date" min={today} value={examDate} onChange={(event) => setExamDate(event.target.value)} />
        </div>
      ) : null}
      {step === 2 ? (
        <div className="mt-6 space-y-4">
          <p className="text-[17px] font-black">How long can you study each day?</p>
          <div className="flex flex-wrap gap-2">
            {HOURS.map((item) => (
              <button key={item.minutes} type="button" className={`rounded-2xl px-4 py-2.5 text-sm font-black transition-colors ${minutes === item.minutes ? "bg-sun text-fg" : "bg-chip"}`} onClick={() => setMinutes(item.minutes)}>
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((day) => (
              <button key={day.id} type="button" aria-pressed={days.includes(day.id)} className={`rounded-2xl px-4 py-2.5 text-sm font-black transition-colors ${days.includes(day.id) ? "bg-fg text-white" : "bg-chip text-fg-3"}`} onClick={() => toggleDay(day.id)}>
                {day.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {step === 3 ? (
        <div className="mt-6 space-y-3 rounded-3xl border border-hairline bg-surface p-6">
          <p className="text-lg font-black">{courses.find((course) => course.id === courseId)?.title ?? "Course"}</p>
          <p className="text-sm text-fg-2">{GOALS.find((item) => item.id === goal)?.label} · {examDate} · {minutes / 60}h</p>
          {placementDone ? null : (
            <p className="rounded-2xl bg-sun-soft px-3 py-2 text-sm text-amber-ink">
              Placement check is not done yet. The plan still builds, but the first sessions are sharper after a check.{" "}
              <Link className="underline" href={`/app/courses/${courseId}/probe`}>Take the check</Link>
            </p>
          )}
          <p className="text-sm font-bold">This uses 1 energy</p>
          {courses.length > 1 ? (
            <label className="block text-xs font-bold text-fg-3">Course
              <select className="mt-1 w-full rounded-2xl border border-hairline bg-surface px-4 py-3 text-sm font-bold text-fg" value={courseId} onChange={(event) => setCourseId(event.target.value)}>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>{course.title}</option>
                ))}
              </select>
            </label>
          ) : null}
          {error ? <p className="text-sm text-danger">{error}</p> : null}
        </div>
      ) : null}
      <div className="mt-6 flex gap-2">
        {step > 0 ? (
          <button type="button" className="press h-12 rounded-2xl bg-chip px-5 text-sm font-black" onClick={() => setStep((value) => value - 1)}>Back</button>
        ) : (
          <Link href="/app/plans" className="inline-flex h-12 items-center rounded-2xl bg-chip px-5 text-sm font-black">Cancel</Link>
        )}
        {step < 3 ? (
          <button type="button" className="press h-12 flex-1 rounded-2xl bg-fg text-sm font-black text-white disabled:opacity-50" disabled={step === 2 && days.length === 0} onClick={() => setStep((value) => value + 1)}>
            Continue
          </button>
        ) : (
          <button type="button" className="press h-12 flex-1 rounded-2xl bg-sun text-sm font-black text-fg shadow-[0_4px_0_var(--color-sun-deep)] disabled:opacity-50" disabled={busy || !courseId || days.length === 0} onClick={() => void build()}>
            {busy ? "Building…" : "Build plan · 1 energy"}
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

  if (error) return <p className="p-6 text-sm text-danger">{error}</p>;
  if (!data) return <p className="p-6 text-sm font-bold text-fg-3">Loading the plan…</p>;
  if (!data.plan) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-sun-soft text-amber-ink"><Icon name="calendar" className="size-8" /></span>
        <h1 className="mt-5 text-[28px] font-black tracking-tight">No study plan yet</h1>
        <p className="mt-2 text-fg-2">Dhi plans every day until your exam, weakest topics first.</p>
        <Link href={`/app/plans/new?course=${courseId}`} className="press mt-6 inline-flex h-12 items-center rounded-2xl bg-fg px-6 text-sm font-black text-white">Build my plan</Link>
      </div>
    );
  }

  const groups = new Map<string, Session[]>();
  for (const session of data.sessions) {
    const list = groups.get(session.scheduledOn) ?? [];
    list.push(session);
    groups.set(session.scheduledOn, list);
  }
  const nextId = data.sessions.find((session) => session.status !== "done" && !session.locked && session.activity !== "exam_day")?.id;
  const exam = new Date(`${data.plan.examDate}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-10 pt-2 sm:px-8">
      <Link href={`/app/courses/${courseId}`} className="inline-flex items-center gap-1.5 text-sm font-black text-fg-3 hover:text-fg">
        <Icon name="back" className="size-4" /> Course
      </Link>
      <h1 className="mt-3 text-[30px] font-black tracking-tight">{data.plan.title}</h1>
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-3xl border border-hairline bg-surface p-5">
        <div className="min-w-0 flex-1 basis-60">
          <div className="flex items-baseline justify-between text-sm font-black">
            <span>{data.plan.percent}% done</span>
            <span className="text-fg-3">Exam on {exam}</span>
          </div>
          <div className="mt-2.5 h-3 overflow-hidden rounded-full bg-chip">
            <div className="bar-fill h-full rounded-full bg-mint" style={{ width: `${Math.max(2, data.plan.percent)}%` }} />
          </div>
        </div>
      </div>

      <div className="mt-8 space-y-8">
        {[...groups.entries()].map(([day, sessions]) => (
          <section key={day} className="grid grid-cols-[64px_minmax(0,1fr)] gap-4">
            <h2 className="pt-3 text-right">
              <span className="block text-xs font-black uppercase tracking-wide text-fg-3">{formatDayLabel(day).split(",")[0]}</span>
              <span className="block text-[22px] font-black leading-tight">{formatDayLabel(day).split(" ").slice(-2)[0]}</span>
            </h2>
            <ul className="space-y-3 border-l-2 border-dashed border-hairline-strong pl-4">
              {sessions.map((session) => {
                const look = LOOK[session.activity] ?? LOOK.learn!;
                const isNext = session.id === nextId;
                const done = session.status === "done";
                return (
                  <li key={session.id}>
                    <button
                      type="button"
                      data-testid="plan-session"
                      disabled={session.locked || session.activity === "exam_day"}
                      className={`group flex w-full items-center gap-4 rounded-3xl bg-surface p-4 text-left transition-all enabled:hover:-translate-y-0.5 enabled:hover:shadow-[0_10px_24px_rgba(30,31,51,0.07)] ${isNext ? "border-2 border-sun" : "border border-hairline"} ${session.locked ? "opacity-70" : ""}`}
                      onClick={() => void open(session)}
                    >
                      <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${done ? "bg-mint-soft text-mint-ink" : look.tile}`} aria-hidden>
                        <Icon name={done ? "tick" : look.icon} className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block font-black ${done ? "text-fg-3 line-through decoration-2" : ""}`}>{session.title}</span>
                        <span className="text-sm font-bold text-fg-3">
                          {session.activity === "exam_day" ? "You've got this" : `${session.durationMin} min`}
                          {done ? " · done" : ""}
                        </span>
                      </span>
                      {isNext ? <span className="shrink-0 rounded-2xl bg-fg px-4 py-2.5 text-sm font-black text-white">Start</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

const LOOK: Record<string, { icon: IconName; tile: string }> = {
  learn: { icon: "spark", tile: "bg-sun-soft text-amber-ink" },
  flashcards: { icon: "cards", tile: "bg-indigo-soft text-indigo" },
  quiz: { icon: "quiz", tile: "bg-mint-soft text-mint-ink" },
  practice_exam: { icon: "check", tile: "bg-clay-soft text-clay-ink" },
  exam_day: { icon: "trophy", tile: "bg-fg text-sun" },
};

export function PlanList() {
  const [plans, setPlans] = useState<{ id: string; courseId: string; courseTitle: string; status: string; percent: number; examDate: string }[] | null>(null);
  useEffect(() => {
    void api<NonNullable<typeof plans>>("/api/v1/plans").then(setPlans).catch(() => setPlans([]));
  }, []);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-10 pt-2 sm:px-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[30px] font-black tracking-tight">Study plans</h1>
        <Link href="/app/plans/new" className="press inline-flex h-11 items-center gap-1.5 rounded-2xl bg-fg px-4 text-sm font-black text-white"><Icon name="plus" className="size-4" /> New plan</Link>
      </div>
      {plans && plans.length === 0 ? (
        <div className="mt-8 rounded-[28px] border-2 border-dashed border-hairline-strong p-10 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-sun-soft text-amber-ink"><Icon name="calendar" className="size-7" /></span>
          <p className="mt-4 text-lg font-black">No plans yet</p>
          <p className="mt-1 text-fg-2">Tell Dhi your exam date and daily time. It plans the rest.</p>
          <Link href="/app/plans/new" className="press mt-5 inline-flex h-12 items-center rounded-2xl bg-sun px-6 text-sm font-black text-fg shadow-[0_4px_0_var(--color-sun-deep)]">Build my first plan</Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {(plans ?? []).map((plan) => (
            <li key={plan.id}>
              <Link href={`/app/courses/${plan.courseId}/plan`} className="flex items-center gap-4 rounded-3xl border border-hairline bg-surface p-5 transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(30,31,51,0.07)]">
                <SolidRing value={plan.percent} size={56} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-black">{plan.courseTitle}</span>
                  <span className="mt-0.5 block text-sm font-bold capitalize text-fg-3">{plan.status} · exam {new Date(`${plan.examDate}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                </span>
                <Icon name="arrow" className="size-5 text-fg-3" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
