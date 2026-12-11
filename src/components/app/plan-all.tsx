/**
 * Plan everything (`/app/plan/all`). docs/PRODUCT_FLOW.md §4.
 *
 * 0. The week-1 report, if the trial ran: what went well, what was hard,
 *    the daily amount Dhi suggests from what the student really managed.
 * 1. Plan for an exam, the next few days, or just today?
 * 2. Exam: pick the date on a calendar; the days left light up one by one.
 * 3. Days off (rest weekdays).
 * 4. Which chapters, from which subjects; which subjects feel tough.
 * 5. Dhi's roadmap as a timeline: give any chapter more or fewer days and
 *    the rest rebalances (`POST /api/v1/roadmap/preview`). Save → calendar.
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { announce, api } from "@/components/app/api";
import { CountUp, dayLabel, MonthGrid, monthLabel, monthOf } from "@/components/app/calendar";
import { Icon } from "@/components/app/marks";
import { Confetti, DhiSays } from "@/components/app/ui";
import { subjectStyle } from "@/lib/subjects";

type Subject = { name: string; color: string; chapters: { id: string; title: string; status: string; topicCount: number }[] };
type Report = { chapterTitle: string; daysStudied: number; testScore: number | null; strong: string[]; weak: string[]; suggestedFocus: number; lines: string[] };
type Preview = {
  start: string;
  end: string;
  studyDays: number;
  daysLeft: number;
  tight: boolean;
  blocks: { chapterId: string; title: string; subject: string; color: string; from: string; to: string; days: number }[];
  revisionDays: string[];
  perDayMinutes: number;
};

const WEEK = [
  { id: 1, label: "Mon" },
  { id: 2, label: "Tue" },
  { id: 3, label: "Wed" },
  { id: 4, label: "Thu" },
  { id: 5, label: "Fri" },
  { id: 6, label: "Sat" },
  { id: 0, label: "Sun" },
];

function todayIso() {
  const now = new Date(Date.now() + 5.5 * 3600_000);
  return now.toISOString().slice(0, 10);
}

function addDaysIso(iso: string, days: number) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function PlanAll() {
  const router = useRouter();
  const today = useMemo(() => todayIso(), []);
  const [report, setReport] = useState<Report | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tough, setTough] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<"exam" | "days" | "today" | null>(null);
  const [examDate, setExamDate] = useState<string | null>(null);
  const [month, setMonth] = useState(monthOf(today));
  const [days, setDays] = useState<number | null>(null);
  const [rest, setRest] = useState<number[]>([]);
  const [restDone, setRestDone] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [chaptersDone, setChaptersDone] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [preview, setPreview] = useState<Preview | null>(null);
  const [saving, setSaving] = useState(false);
  const [party, setParty] = useState(false);
  const [newSubject, setNewSubject] = useState("");
  const [newChapter, setNewChapter] = useState("");

  const loadSubjects = useCallback(() => {
    void api<Subject[]>("/api/v1/subjects").then(setSubjects).catch(() => undefined);
  }, []);

  useEffect(() => {
    loadSubjects();
    void api<Report>("/api/v1/trial/report").then(setReport).catch(() => undefined);
    void api<{ hardSubjects: string[] } | null>("/api/v1/me/profile").then((profile) => setTough(new Set(profile?.hardSubjects ?? []))).catch(() => undefined);
  }, [loadSubjects]);

  const lit = useMemo(() => {
    if (mode !== "exam" || !examDate) return undefined;
    const set = new Set<string>();
    for (let cursor = today; cursor < examDate; cursor = addDaysIso(cursor, 1)) set.add(cursor);
    return set;
  }, [mode, examDate, today]);

  const payload = useMemo(
    () => ({
      mode: mode === "exam" ? "exam" : "days",
      examDate: mode === "exam" ? examDate : undefined,
      days: mode === "today" ? 1 : mode === "days" ? days : undefined,
      restWeekdays: mode === "today" ? [] : rest,
      chapters: [...picked].map((id) => {
        const subject = subjects.find((item) => item.chapters.some((chapter) => chapter.id === id));
        return { id, weak: subject ? tough.has(subject.name) : false, days: overrides[id] ?? null };
      }),
    }),
    [mode, examDate, days, rest, picked, subjects, tough, overrides],
  );

  useEffect(() => {
    if (!chaptersDone || picked.size === 0) return;
    let cancelled = false;
    void api<Preview>("/api/v1/roadmap/preview", { method: "POST", body: JSON.stringify(payload) })
      .then((row) => {
        if (!cancelled) setPreview(row);
      })
      .catch((reason: Error) => announce(reason.message));
    return () => {
      cancelled = true;
    };
  }, [chaptersDone, picked, payload]);

  async function addChapter() {
    if (!newSubject.trim() || newChapter.trim().length < 2) return;
    const created = await api<{ id: string }>("/api/v1/chapters", { method: "POST", body: JSON.stringify({ subject: newSubject, title: newChapter }) });
    setPicked((current) => new Set(current).add(created.id));
    setNewChapter("");
    loadSubjects();
  }

  async function save() {
    setSaving(true);
    try {
      await api("/api/v1/roadmap", { method: "POST", body: JSON.stringify(payload) });
      setParty(true);
      window.setTimeout(() => router.push("/app/calendar"), 1800);
    } catch (reason) {
      announce(reason instanceof Error ? reason.message : "Could not save the plan");
      setSaving(false);
    }
  }

  const when = mode === "exam" ? examDate : mode ? (mode === "today" ? 1 : days) : null;
  const ready = mode === "today" || (mode === "exam" && examDate) || (mode === "days" && days);
  const restStep = ready && mode !== "today";

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-2 sm:px-6">
      {party ? <Confetti /> : null}
      <Link href="/app/calendar" className="inline-flex items-center gap-1.5 text-sm font-bold text-fg-3 hover:text-fg"><Icon name="back" className="size-4" /> My calendar</Link>
      <h1 className="mt-3 text-[30px] font-extrabold tracking-tight">Plan with Dhi</h1>

      <div className="mt-6 space-y-5">
        {report ? (
          <section className="rise-in neu rounded-[30px] p-6">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-sun-deep">Your week with Dhi · {report.chapterTitle}</p>
            <ul className="mt-3 space-y-2">
              {report.lines.map((line) => (
                <li key={line} className="flex gap-3 text-[15px] leading-relaxed"><Icon name="tick" className="mt-1 size-4 shrink-0 text-mint" />{line}</li>
              ))}
            </ul>
            {report.weak.length ? <p className="mt-3 text-sm font-semibold text-clay-ink">Needs another look: {report.weak.join(", ")}</p> : null}
          </section>
        ) : null}

        <DhiSays>What are we planning for?</DhiSays>
        <div className="msg-in grid grid-cols-3 gap-3">
          {([
            ["exam", "An exam", "Pick the date"],
            ["days", "A few days", "3, 7 or 14 days"],
            ["today", "Just today", "One day only"],
          ] as const).map(([id, label, hint]) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => { setMode(id); setPreview(null); setChaptersDone(false); }} className="neu-key rounded-2xl p-4 text-left">
              <span className="block font-extrabold">{label}</span>
              <span className="text-xs font-semibold text-fg-3">{hint}</span>
            </button>
          ))}
        </div>

        {mode === "exam" ? (
          <>
            <DhiSays>When is the exam? Tap the date.</DhiSays>
            <section className="msg-in neu rounded-[30px] p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-lg font-extrabold">{monthLabel(month)}</p>
                <div className="neu-in-sm flex rounded-xl p-1">
                  <button type="button" aria-label="Previous month" className="grid size-9 place-items-center rounded-lg" onClick={() => setMonth(addDaysIso(`${month}-01`, -1).slice(0, 7))}><Icon name="back" className="size-4" /></button>
                  <button type="button" aria-label="Next month" className="grid size-9 place-items-center rounded-lg" onClick={() => setMonth(addDaysIso(`${month}-28`, 7).slice(0, 7))}><Icon name="back" className="size-4 rotate-180" /></button>
                </div>
              </div>
              <MonthGrid
                key={`${month}-${examDate ?? ""}`}
                month={month}
                today={today}
                selected={examDate}
                highlight={lit}
                isDisabled={(date) => date <= today}
                onPick={(date) => { setExamDate(date); setPreview(null); }}
                renderDay={(date) => (date === examDate ? <Icon name="trophy" className="star-pop mx-auto mt-1 size-5 text-sun-deep" /> : null)}
              />
            </section>
            {examDate ? (
              <div className="pop-in neu flex items-center gap-4 rounded-[26px] p-5">
                <span className="text-[44px] font-extrabold leading-none text-sun-deep"><CountUp value={lit?.size ?? 0} /></span>
                <span className="text-[15px] font-semibold text-fg-2">days to plan before <b className="text-fg">{dayLabel(examDate)}</b>. Plenty, if we use them well.</span>
              </div>
            ) : null}
          </>
        ) : null}

        {mode === "days" ? (
          <>
            <DhiSays>How many days should I plan?</DhiSays>
            <div className="msg-in flex gap-3">
              {[3, 7, 14].map((count) => (
                <button key={count} type="button" aria-pressed={days === count} onClick={() => { setDays(count); setPreview(null); }} className="neu-key flex-1 rounded-2xl p-4 text-center">
                  <span className="block text-2xl font-extrabold">{count}</span>
                  <span className="text-xs font-semibold text-fg-3">days</span>
                </button>
              ))}
            </div>
          </>
        ) : null}

        {restStep ? (
          <>
            <DhiSays>Any day you want completely off? Rest is part of the plan.</DhiSays>
            <div className="msg-in neu rounded-[26px] p-4">
              <div className="flex flex-wrap gap-2">
                {WEEK.map((day) => (
                  <button key={day.id} type="button" aria-pressed={rest.includes(day.id)} onClick={() => { setRest((current) => (current.includes(day.id) ? current.filter((item) => item !== day.id) : [...current, day.id])); setPreview(null); }} className="neu-key h-11 min-w-14 rounded-xl px-3 text-sm font-bold">
                    {day.label}
                  </button>
                ))}
              </div>
              {!restDone ? (
                <button type="button" onClick={() => setRestDone(true)} className="sun-key mt-4 h-11 rounded-xl px-5 text-sm font-extrabold">{rest.length ? "Done" : "No days off"}</button>
              ) : null}
            </div>
          </>
        ) : null}

        {(mode === "today" || (restStep && restDone)) && when ? (
          <>
            <DhiSays>Which chapters should go in? Tap the subjects that feel tough and they get more time.</DhiSays>
            <section className="msg-in space-y-3">
              {subjects.map((subject) => (
                <div key={subject.name} className="neu rounded-[26px] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="flex items-center gap-2 font-extrabold"><span className="size-2.5 rounded-full" style={{ background: subject.color }} />{subject.name}</p>
                    <button type="button" aria-pressed={tough.has(subject.name)} onClick={() => { setTough((current) => { const next = new Set(current); if (next.has(subject.name)) next.delete(subject.name); else next.add(subject.name); return next; }); }} className="neu-key h-8 rounded-lg px-3 text-xs font-bold">
                      {tough.has(subject.name) ? "Feels tough ✓" : "Feels tough?"}
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {subject.chapters.filter((chapter) => chapter.status !== "prepared").map((chapter) => (
                      <button key={chapter.id} type="button" aria-pressed={picked.has(chapter.id)} onClick={() => { setPicked((current) => { const next = new Set(current); if (next.has(chapter.id)) next.delete(chapter.id); else next.add(chapter.id); return next; }); }} className="neu-key rounded-xl px-3 py-2 text-left text-sm font-bold">
                        {chapter.title}
                        <span className="ml-1.5 text-[11px] font-semibold text-fg-3">{chapter.topicCount ? `${chapter.topicCount} topics` : "no notes yet"}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div className="neu-sm rounded-[22px] p-4">
                <p className="text-sm font-extrabold">Add a chapter (notes can come later)</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-[150px_1fr_auto]">
                  <input list="subject-names" value={newSubject} onChange={(event) => setNewSubject(event.target.value)} placeholder="Subject" className="neu-in-sm h-11 rounded-xl px-3 text-sm font-semibold outline-none" />
                  <datalist id="subject-names">{["Physics", "Chemistry", "Biology", "Maths", "English", "Hindi", "History", "Geography", ...subjects.map((item) => item.name)].map((name) => <option key={name} value={name} />)}</datalist>
                  <input value={newChapter} onChange={(event) => setNewChapter(event.target.value)} onKeyDown={(event) => event.key === "Enter" && void addChapter()} placeholder="Chapter name" className="neu-in-sm h-11 rounded-xl px-3 text-sm font-semibold outline-none" />
                  <button type="button" onClick={() => void addChapter()} className="neu-key h-11 rounded-xl px-4 text-sm font-extrabold"><Icon name="plus" className="size-4" /></button>
                </div>
              </div>
              {!chaptersDone ? (
                <button type="button" disabled={picked.size === 0} onClick={() => setChaptersDone(true)} className="sun-key flex h-13 w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[15px] font-extrabold disabled:opacity-45">
                  Make my plan <Icon name="spark" className="size-4" />
                </button>
              ) : null}
            </section>
          </>
        ) : null}

        {chaptersDone && preview ? (
          <>
            <DhiSays>
              Here&apos;s my plan: {preview.studyDays} study day{preview.studyDays === 1 ? "" : "s"}{preview.revisionDays.length ? `, the last ${preview.revisionDays.length} for revision and chapter tests` : ""}. Subjects take turns so it never gets boring. Busiest day is about {preview.perDayMinutes} minutes.
              {preview.tight ? " It's tight, so each chapter is squeezed. Fewer chapters, or a later date, would feel calmer." : ""}
              {report ? ` Last week you managed about ${report.suggestedFocus} minutes a day, so I've kept sessions small.` : ""}
            </DhiSays>
            <section className="msg-in neu rounded-[30px] p-4 sm:p-5">
              <ol className="space-y-3">
                {preview.blocks.map((block, index) => (
                  <li key={block.chapterId} className="pop-in flex items-center gap-3" style={{ animationDelay: `${index * 90}ms` }}>
                    <span className="h-12 w-1.5 shrink-0 rounded-full" style={{ background: block.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-extrabold">{block.title}</span>
                      <span className="block text-xs font-semibold text-fg-3">{block.subject} · {dayLabel(block.from, "short")}{block.days > 1 ? ` → ${dayLabel(block.to, "short")}` : ""}</span>
                    </span>
                    <span className="neu-in-sm flex items-center rounded-xl">
                      <button type="button" aria-label={`Less time for ${block.title}`} disabled={block.days <= 1} onClick={() => setOverrides((current) => ({ ...current, [block.chapterId]: Math.max(1, block.days - 1) }))} className="grid size-9 place-items-center text-lg font-extrabold disabled:opacity-30">−</button>
                      <span className="w-14 text-center text-sm font-extrabold">{block.days} day{block.days === 1 ? "" : "s"}</span>
                      <button type="button" aria-label={`More time for ${block.title}`} onClick={() => setOverrides((current) => ({ ...current, [block.chapterId]: block.days + 1 }))} className="grid size-9 place-items-center text-lg font-extrabold">+</button>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="mt-5 flex h-3 overflow-hidden rounded-full">
                {preview.blocks.map((block) => (
                  <span key={block.chapterId} style={{ flex: block.days, background: block.color }} />
                ))}
                {preview.revisionDays.length ? <span style={{ flex: preview.revisionDays.length, background: subjectStyle("Revision").color, opacity: 0.35 }} /> : null}
              </div>
            </section>
            <button type="button" disabled={saving} onClick={() => void save()} className="sun-key flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold disabled:opacity-60">
              {saving ? "Putting it on your calendar…" : "Looks good, save my plan"} <Icon name="arrow" className="size-5" />
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
