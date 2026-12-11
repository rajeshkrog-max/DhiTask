/**
 * My calendar (`/app/calendar`) and the shared month grid.
 *
 * Day-level, never clock times: each day shows which subjects and chapters
 * are on, as soft coloured pills. Today glows; finished days get a star;
 * the exam day gets a trophy. Tapping a day opens its sessions, each with a
 * Start button. Missed sessions are offered a gentle "move to today", never
 * a red failure. Reads `GET /api/v1/calendar`.
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { announce, api } from "@/components/app/api";
import { Icon } from "@/components/app/marks";
import { ACTIVITY_LABEL, StepIcon, SubjectChip } from "@/components/app/ui";

export type CalendarItem = {
  taskId: string;
  chapterId: string;
  chapterTitle: string;
  subject: string;
  color: string;
  soft: string;
  activity: "learn" | "flashcards" | "quiz" | "practice_exam" | "exam_day";
  title: string;
  durationMin: number;
  status: "done" | "planned" | "missed";
};

export type Calendar = {
  today: string;
  days: { date: string; items: CalendarItem[] }[];
  subjects: { name: string; color: string }[];
  trial: { courseId: string; start: string; end: string; day: number; finished: boolean } | null;
  roadmap: { mode: "exam" | "days"; end: string; daysLeft: number } | null;
  missed: number;
  studiedDates: string[];
  hasPlan: boolean;
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function monthOf(iso: string) {
  return iso.slice(0, 7);
}

function shiftMonth(month: string, by: number) {
  const [year, mon] = month.split("-").map(Number) as [number, number];
  const date = new Date(Date.UTC(year, mon - 1 + by, 1));
  return date.toISOString().slice(0, 7);
}

function monthCells(month: string): (string | null)[] {
  const [year, mon] = month.split("-").map(Number) as [number, number];
  const first = new Date(Date.UTC(year, mon - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const days = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push(`${month}-${String(day).padStart(2, "0")}`);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function monthLabel(month: string) {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function dayLabel(iso: string, style: "long" | "short" = "long") {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", style === "long" ? { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" } : { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** Animated number for countdowns. */
export function CountUp({ value, ms = 900 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / ms);
      setShown(Math.round(value * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return <>{shown}</>;
}

export function MonthGrid({
  month,
  today,
  selected,
  onPick,
  renderDay,
  isDisabled,
  highlight,
}: {
  month: string;
  today: string;
  selected?: string | null;
  onPick?: (date: string) => void;
  renderDay?: (date: string) => ReactNode;
  isDisabled?: (date: string) => boolean;
  /** Dates to light up in sequence (days left before an exam). */
  highlight?: Set<string>;
}) {
  const cells = useMemo(() => monthCells(month), [month]);
  const litOrder = useMemo(() => new Map([...(highlight ?? [])].sort().map((date, index) => [date, index] as const)), [highlight]);
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 pb-2 sm:gap-2.5">
        {WEEKDAYS.map((day) => (
          <span key={day} className="text-center text-[11px] font-bold uppercase tracking-wider text-fg-3">{day}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
        {cells.map((date, index) => {
          if (!date) return <span key={`empty-${index}`} />;
          const disabled = isDisabled?.(date) ?? false;
          const isToday = date === today;
          const isSelected = date === selected;
          const lit = highlight?.has(date);
          const delay = lit ? ((litOrder.get(date) ?? 0) + 1) * 28 : index * 12;
          return (
            <button
              key={date}
              type="button"
              disabled={disabled || !onPick}
              onClick={() => onPick?.(date)}
              aria-pressed={isSelected}
              aria-label={dayLabel(date)}
              className={`pop-in relative flex min-h-[54px] flex-col items-stretch rounded-2xl p-1.5 text-left transition-[box-shadow,transform] sm:min-h-[92px] sm:p-2 ${
                isSelected ? "neu-in-sm" : "neu-sm hover:-translate-y-0.5"
              } ${isToday && !isSelected ? "today-glow" : ""} ${disabled ? "opacity-40" : ""} ${lit ? "!bg-sun-soft" : ""}`}
              style={{ animationDelay: `${delay}ms` }}
            >
              <span className={`text-[12px] font-extrabold sm:text-sm ${isToday ? "text-sun-deep" : "text-fg-2"}`}>{Number(date.slice(8))}</span>
              {renderDay?.(date)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CalendarScreen() {
  const router = useRouter();
  const [data, setData] = useState<Calendar | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  function load() {
    void api<Calendar>("/api/v1/calendar").then((calendar) => {
      setData(calendar);
      setMonth((current) => current ?? monthOf(calendar.today));
      setSelected((current) => current ?? calendar.today);
    });
  }

  useEffect(load, []);

  const byDate = useMemo(() => new Map((data?.days ?? []).map((day) => [day.date, day.items])), [data]);

  async function start(item: CalendarItem) {
    setBusy(item.taskId);
    try {
      const opened = await api<{ href: string }>(`/api/v1/tasks/${item.taskId}/open`, { method: "POST" });
      router.push(opened.href);
    } catch (reason) {
      announce(reason instanceof Error ? reason.message : "Could not open it");
      setBusy(null);
    }
  }

  async function roll() {
    const result = await api<{ moved: number }>("/api/v1/calendar/roll", { method: "POST" });
    announce(result.moved > 0 ? "Moved to today. Fresh start." : "Nothing to move");
    load();
  }

  if (!data || !month) {
    return <div className="mx-auto h-[70vh] w-full max-w-5xl animate-pulse px-4 sm:px-8"><div className="neu h-full rounded-[32px]" /></div>;
  }

  if (!data.hasPlan) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 pb-12 pt-6 text-center sm:px-8">
        <span className="float-soft neu mx-auto grid size-20 place-items-center rounded-[28px] text-sun-deep"><Icon name="calendar" className="size-9" /></span>
        <h1 className="mt-6 text-[28px] font-extrabold tracking-tight">Your calendar is waiting</h1>
        <p className="mt-2 text-[15px] text-fg-2">Start with one subject for 7 days. Dhi will fill this with small, doable sessions.</p>
        <Link href="/app/plan/start" className="sun-key mx-auto mt-7 inline-flex h-14 items-center gap-2 rounded-2xl px-7 text-base font-extrabold">
          Start my 7-day plan <Icon name="arrow" className="size-5" />
        </Link>
      </div>
    );
  }

  const items = selected ? (byDate.get(selected) ?? []) : [];
  const studied = new Set(data.studiedDates);
  const examDay = data.roadmap?.mode === "exam" ? data.roadmap.end : null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-12 pt-2 sm:px-8">
      <header className="rise-in flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-fg-3">My calendar</p>
          <h1 className="mt-1 text-[30px] font-extrabold tracking-tight">{monthLabel(month)}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {data.roadmap ? (
            <span className="neu-sm inline-flex h-12 items-center gap-2 rounded-2xl px-4">
              <span className="text-2xl font-extrabold text-sun-deep"><CountUp value={data.roadmap.daysLeft} /></span>
              <span className="text-sm font-bold text-fg-2">{data.roadmap.mode === "exam" ? "days to your exam" : "days planned"}</span>
            </span>
          ) : null}
          {data.trial ? (
            <span className="neu-sm inline-flex h-12 items-center gap-2 rounded-2xl px-4">
              <span className="text-sm font-bold text-fg-2">7 days with Dhi</span>
              <span className="flex gap-1">
                {Array.from({ length: 7 }, (_, index) => (
                  <span key={index} className={`size-2.5 rounded-full ${index < data.trial!.day ? "bg-sun" : "neu-in-sm"}`} />
                ))}
              </span>
            </span>
          ) : null}
          <div className="neu-in-sm flex rounded-2xl p-1">
            <button type="button" aria-label="Previous month" className="grid size-10 place-items-center rounded-xl hover:bg-surface" onClick={() => setMonth(shiftMonth(month, -1))}><Icon name="back" className="size-5" /></button>
            <button type="button" aria-label="Next month" className="grid size-10 place-items-center rounded-xl hover:bg-surface" onClick={() => setMonth(shiftMonth(month, 1))}><Icon name="back" className="size-5 rotate-180" /></button>
          </div>
        </div>
      </header>

      {data.subjects.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">{data.subjects.map((subject) => <SubjectChip key={subject.name} name={subject.name} color={subject.color} />)}</div>
      ) : null}

      {data.missed > 0 ? (
        <div className="msg-in neu-sm mt-5 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3">
          <span className="grid size-9 place-items-center rounded-xl bg-sun-soft text-amber-ink"><Icon name="spark" className="size-4" /></span>
          <p className="min-w-0 flex-1 text-sm font-semibold text-fg-2">{data.missed} session{data.missed === 1 ? "" : "s"} from earlier days are still waiting. No problem, life happens.</p>
          <button type="button" onClick={() => void roll()} className="sun-key h-10 rounded-xl px-4 text-sm font-extrabold">Move them to today</button>
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <section aria-label="Month" className="neu rounded-[32px] p-3 sm:p-5">
          <MonthGrid
            key={month}
            month={month}
            today={data.today}
            selected={selected}
            onPick={setSelected}
            renderDay={(date) => {
              const list = byDate.get(date) ?? [];
              const chapters = [...new Map(list.map((item) => [item.chapterId, item])).values()];
              const allDone = list.length > 0 && list.every((item) => item.status === "done");
              return (
                <>
                  {allDone || (studied.has(date) && date < data.today) ? (
                    <span className="star-pop absolute right-1.5 top-1.5 text-[13px] text-sun-deep sm:text-base" aria-label="Done">★</span>
                  ) : null}
                  {date === examDay ? <span className="absolute right-1.5 top-1.5 text-sun-deep"><Icon name="trophy" className="size-4" /></span> : null}
                  <span className="mt-1 flex flex-col gap-1">
                    {chapters.slice(0, 2).map((item) => (
                      <span key={item.chapterId} className="flex items-center gap-1 truncate rounded-lg px-1 py-0.5 text-[10px] font-bold sm:px-1.5 sm:text-[11px]" style={{ background: `${item.color}1c`, color: item.color }}>
                        <span className="size-1.5 shrink-0 rounded-full" style={{ background: item.color }} />
                        <span className="hidden truncate sm:inline">{item.subject}</span>
                      </span>
                    ))}
                    {chapters.length > 2 ? <span className="text-[10px] font-bold text-fg-3">+{chapters.length - 2}</span> : null}
                  </span>
                </>
              );
            }}
          />
        </section>

        <aside aria-label="Selected day" className="lg:sticky lg:top-24 lg:self-start">
          <div className="neu rounded-[32px] p-5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-fg-3">{selected === data.today ? "Today" : selected && selected < data.today ? "Earlier" : "Coming up"}</p>
            <h2 className="mt-1 text-xl font-extrabold">{selected ? dayLabel(selected) : ""}</h2>
            {items.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-chip px-4 py-4 text-sm font-semibold text-fg-3">{selected === examDay ? "Exam day. You've got this." : "A free day. Rest is part of the plan."}</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {items.map((item, index) => (
                  <li key={item.taskId} className="msg-in" style={{ animationDelay: `${index * 50}ms` }}>
                    <div className={`flex items-center gap-3 rounded-2xl p-3 ${item.status === "done" ? "neu-in-sm" : "neu-sm"}`}>
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: item.soft, color: item.color }}>
                        {item.status === "done" ? <Icon name="tick" className="size-5" /> : <StepIcon step={item.activity === "flashcards" ? "cards" : item.activity === "quiz" ? "test" : item.activity === "learn" ? "learn" : "exam"} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-sm font-extrabold ${item.status === "done" ? "text-fg-3 line-through decoration-2" : ""}`}>{item.title.replace(/^[^·]+·\s*/, "")}</span>
                        <span className="block truncate text-xs font-semibold text-fg-3">{ACTIVITY_LABEL[item.activity] ?? ""} · {item.chapterTitle} · {item.durationMin} min</span>
                      </span>
                      {item.status !== "done" ? (
                        <button type="button" disabled={busy === item.taskId} onClick={() => void start(item)} className={`${selected === data.today ? "sun-key" : "neu-key"} h-9 shrink-0 rounded-xl px-3.5 text-xs font-extrabold disabled:opacity-50`}>
                          {busy === item.taskId ? "…" : "Start"}
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link href="/app/plan/all" className="neu-key mt-4 flex items-center gap-3 rounded-2xl p-4">
            <span className="grid size-10 place-items-center rounded-xl bg-indigo-soft text-indigo"><Icon name="spark" className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold">{data.roadmap ? "Adjust my plan" : "Plan all my subjects"}</span>
              <span className="block text-xs font-semibold text-fg-3">{data.roadmap ? "More or less time for a chapter" : "Exam date, every subject, balanced"}</span>
            </span>
            <Icon name="arrow" className="size-4 text-fg-3" />
          </Link>
        </aside>
      </div>
    </div>
  );
}
