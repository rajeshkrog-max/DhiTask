/**
 * Start my 7-day plan (`/app/plan/start`).
 *
 * A short conversation with Dhi (docs/PRODUCT_FLOW.md §2):
 * 1. Which subject this week? Subjects the student called tough come first.
 * 2. Which chapter? Their own notes (upload, or a chapter they already have),
 *    or Dhi's ready chapter for that subject.
 * 3. When do they usually get calm time? (day-level, no clock)
 * 4. How long can they focus before the mind wanders? 15 / 25 / 40 min.
 * Then Dhi builds the week and the 7 days pop in one by one.
 */
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { announce, api } from "@/components/app/api";
import { Icon } from "@/components/app/marks";
import { DhiSays, SubjectChip, useTyping, YouSaid } from "@/components/app/ui";
import { UploadPanel } from "@/components/app/upload-panel";
import { Chip } from "@/components/app/welcome";
import { FOCUS_MINUTES, STUDY_TIMES } from "@/lib/student-options";
import { subjectStyle } from "@/lib/subjects";

type Subject = { name: string; color: string; chapters: { id: string; title: string; status: string; topicCount: number }[] };
type Sample = { id: string; subject: string; title: string; classLevel: string; blurb: string; topics: number; color: string };
type Profile = { callName: string; hardSubjects: string[]; studyTime: string | null; focusMinutes?: number } | null;
type Day = { date: string; items: { title: string; color: string; activity: string; durationMin: number }[] };

const COMMON = ["Physics", "Chemistry", "Biology", "Maths", "English", "Social science"];

export function PlanStart() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [step, setStep] = useState(0);
  const [subject, setSubject] = useState<string | null>(null);
  const [chapter, setChapter] = useState<{ id: string; title: string } | null>(null);
  const [studyTime, setStudyTime] = useState<string | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const [building, setBuilding] = useState(false);
  const [week, setWeek] = useState<Day[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const typing = useTyping(`${step}-${Boolean(week)}`, 650);

  useEffect(() => {
    void api<Profile>("/api/v1/me/profile").then((row) => {
      setProfile(row);
      if (row?.studyTime) setStudyTime(row.studyTime);
      if (row?.focusMinutes) setFocus(row.focusMinutes);
    });
    void api<Subject[]>("/api/v1/subjects").then(setSubjects).catch(() => undefined);
    void api<Sample[]>("/api/v1/samples").then(setSamples).catch(() => undefined);
  }, []);

  const tough = profile?.hardSubjects ?? [];
  const options = [...new Set([...tough, ...subjects.map((item) => item.name), ...COMMON])].slice(0, 10);
  const name = profile?.callName ? `${profile.callName}, ` : "";
  const mine = subjects.find((item) => item.name === subject)?.chapters.filter((item) => item.topicCount > 0) ?? [];
  const sample = samples.find((item) => item.subject === subject);
  const otherSamples = samples.filter((item) => item.subject !== subject);

  async function pickSample(id: string) {
    const tried = await api<{ id: string }>(`/api/v1/samples/${id}/try`, { method: "POST" });
    const picked = samples.find((item) => item.id === id);
    if (picked && picked.subject !== subject) setSubject(picked.subject);
    setChapter({ id: tried.id, title: picked?.title ?? "Ready chapter" });
    setStep(2);
  }

  async function build() {
    if (!chapter || !focus) return;
    setBuilding(true);
    try {
      await api("/api/v1/trial", { method: "POST", body: JSON.stringify({ courseId: chapter.id, studyTime: studyTime ?? undefined, focusMinutes: focus }) });
      const calendar = await api<{ days: Day[] }>("/api/v1/calendar");
      setWeek(calendar.days.slice(0, 7));
    } catch (reason) {
      announce(reason instanceof Error ? reason.message : "Could not build the plan");
    } finally {
      setBuilding(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col px-4 pb-10 pt-6 sm:px-6">
      <header className="flex items-center gap-3">
        <button type="button" onClick={() => router.push("/app")} aria-label="Close" className="neu-key grid size-10 place-items-center rounded-full"><Icon name="close" className="size-5" /></button>
        <div className="neu-in-sm h-3 flex-1 overflow-hidden rounded-full">
          <div className="h-full rounded-full bg-gradient-to-r from-[#ffcd57] to-[#f5a91f] transition-[width] duration-500" style={{ width: `${week ? 100 : Math.max(6, (step / 4) * 100)}%` }} />
        </div>
      </header>

      <main id="main" className="mt-6 flex-1 space-y-5">
        <DhiSays>
          <p>{name}let&apos;s not plan your whole life today. Just <b>one subject, 7 days</b>, small sessions. If you like how it feels, we plan everything together after.</p>
        </DhiSays>

        {/* 1. Subject */}
        {step === 0 ? (
          typing ? <DhiSays typing /> : (
            <>
              <DhiSays>Which subject should we start with this week?{tough.length ? " The ones you called tough are first." : ""}</DhiSays>
              <div className="msg-in neu rounded-[28px] p-4">
                <div className="flex flex-wrap gap-2.5">
                  {options.map((option) => (
                    <Chip key={option} on={subject === option} onClick={() => { setSubject(option); setStep(1); }}>
                      <span className="size-2 rounded-full" style={{ background: subjectStyle(option).color }} />
                      {option}
                      {tough.includes(option) ? <span className="text-[11px] font-bold text-clay">tough</span> : null}
                    </Chip>
                  ))}
                </div>
              </div>
            </>
          )
        ) : (
          <YouSaid>{subject}</YouSaid>
        )}

        {/* 2. Chapter */}
        {step === 1 ? (
          typing ? <DhiSays typing /> : (
            <>
              <DhiSays>Nice. Which {subject} chapter? Your own notes work best, but you can try mine first.</DhiSays>
              <div className="msg-in space-y-3">
                {mine.map((item) => (
                  <button key={item.id} type="button" onClick={() => { setChapter({ id: item.id, title: item.title }); setStep(2); }} className="neu-key flex w-full items-center gap-3 rounded-2xl p-4 text-left">
                    <span className="grid size-11 place-items-center rounded-xl" style={{ background: subjectStyle(subject ?? "").soft, color: subjectStyle(subject ?? "").color }}><Icon name="page" className="size-5" /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate font-extrabold">{item.title}</span><span className="text-xs font-semibold text-fg-3">{item.topicCount} topics · your notes</span></span>
                    <Icon name="arrow" className="size-4 text-fg-3" />
                  </button>
                ))}
                {sample ? (
                  <button type="button" onClick={() => void pickSample(sample.id)} className="neu-key flex w-full items-center gap-3 rounded-2xl p-4 text-left">
                    <span className="grid size-11 place-items-center rounded-xl bg-sun-soft text-amber-ink"><Icon name="spark" className="size-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-extrabold">Try Dhi&apos;s ready chapter</span>
                      <span className="block text-xs font-semibold text-fg-3">{sample.title} · {sample.classLevel} · {sample.topics} topics</span>
                    </span>
                    <Icon name="arrow" className="size-4 text-fg-3" />
                  </button>
                ) : null}
                <div className="neu rounded-[28px] p-3">
                  <p className="px-2 pb-2 pt-1 text-sm font-extrabold">Upload your {subject} notes</p>
                  <UploadPanel compact subject={subject ?? undefined} onBusy={setUploading} onDone={(created) => { setChapter({ id: created.courseId, title: created.title }); setStep(2); }} />
                </div>
                {!sample && otherSamples.length > 0 && !uploading ? (
                  <div className="rounded-2xl px-2 pt-1">
                    <p className="text-xs font-bold text-fg-3">No notes handy? Try a ready chapter in another subject:</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {otherSamples.map((item) => (
                        <button key={item.id} type="button" onClick={() => void pickSample(item.id)} className="neu-key rounded-xl px-3 py-2 text-xs font-bold">
                          <SubjectChip name={item.subject} color={item.color} small /> <span className="ml-1">{item.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          )
        ) : step > 1 && chapter ? (
          <YouSaid>{chapter.title}</YouSaid>
        ) : null}

        {/* 3. When */}
        {step === 2 ? (
          typing ? <DhiSays typing /> : (
            <>
              <DhiSays>When do you usually get some calm time? No exact clock, just roughly.</DhiSays>
              <div className="msg-in neu grid grid-cols-2 gap-3 rounded-[28px] p-4">
                {STUDY_TIMES.map((item) => (
                  <button key={item.id} type="button" aria-pressed={studyTime === item.id} onClick={() => { setStudyTime(item.id); setStep(3); }} className="neu-key rounded-2xl p-4 text-left">
                    <span className="block font-extrabold">{item.label}</span>
                    <span className="mt-0.5 block text-xs font-semibold text-fg-3">{item.hint}</span>
                  </button>
                ))}
              </div>
            </>
          )
        ) : step > 2 ? (
          <YouSaid>{STUDY_TIMES.find((item) => item.id === studyTime)?.label}</YouSaid>
        ) : null}

        {/* 4. Focus */}
        {step === 3 ? (
          typing ? <DhiSays typing /> : (
            <>
              <DhiSays>Honest question, no judging: how long can you focus before your mind starts wandering?</DhiSays>
              <div className="msg-in neu grid grid-cols-3 gap-3 rounded-[28px] p-4">
                {FOCUS_MINUTES.map((minutes) => (
                  <button key={minutes} type="button" aria-pressed={focus === minutes} onClick={() => { setFocus(minutes); setStep(4); }} className="neu-key rounded-2xl p-4 text-center">
                    <span className="block text-2xl font-extrabold">{minutes}</span>
                    <span className="text-xs font-semibold text-fg-3">minutes</span>
                  </button>
                ))}
              </div>
            </>
          )
        ) : step > 3 ? (
          <YouSaid>{focus} minutes</YouSaid>
        ) : null}

        {/* 5. Build */}
        {step === 4 && !week ? (
          typing ? <DhiSays typing /> : (
            <>
              <DhiSays>
                Perfect. Here&apos;s the idea: one small topic a day in {focus}-minute sessions, flashcards the same day, a quick test the next day, and a week test on day 7. Nothing is locked; if a day goes wrong, we just move it.
              </DhiSays>
              <button type="button" disabled={building} onClick={() => void build()} className="sun-key msg-in flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold disabled:opacity-60">
                {building ? "Dhi is planning your week…" : "Build my 7 days"} <Icon name="spark" className="size-5" />
              </button>
            </>
          )
        ) : null}

        {week ? (
          <section aria-label="Your 7 days" className="space-y-4">
            <DhiSays>Here&apos;s your week. Day 1 is today.</DhiSays>
            <ol className="grid grid-cols-1 gap-3">
              {week.map((day, index) => (
                <li key={day.date} className="pop-in" style={{ animationDelay: `${200 + index * 140}ms` }}>
                  <div className={`flex items-center gap-4 rounded-[22px] p-4 ${index === 0 ? "neu today-glow" : "neu-sm"}`}>
                    <span className={`grid size-12 shrink-0 place-items-center rounded-2xl text-center ${index === 0 ? "bg-sun text-fg" : "neu-in-sm text-fg-2"}`}>
                      <span className="text-[10px] font-bold uppercase leading-none">Day</span>
                      <span className="text-lg font-extrabold leading-none">{index + 1}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-extrabold">{day.items.find((item) => item.activity === "learn")?.title.replace(/^Learn · /, "") ?? (day.items.some((item) => item.activity === "practice_exam") ? "Week test" : "Light revision")}</span>
                      <span className="block text-xs font-semibold text-fg-3">{day.items.length} small session{day.items.length === 1 ? "" : "s"} · {day.items.reduce((sum, item) => sum + item.durationMin, 0)} min</span>
                    </span>
                    {index === 6 ? <Icon name="trophy" className="size-5 text-sun-deep" /> : null}
                  </div>
                </li>
              ))}
            </ol>
            <button type="button" onClick={() => router.push("/app")} className="sun-key pop-in flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold" style={{ animationDelay: "1300ms" }}>
              Start day 1 <Icon name="arrow" className="size-5" />
            </button>
          </section>
        ) : null}
      </main>
    </div>
  );
}
