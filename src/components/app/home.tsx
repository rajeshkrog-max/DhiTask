/**
 * Home (`/app`). Calm by design (docs/PRODUCT_FLOW.md):
 *
 * - Nothing planned yet: a greeting, one main card "Start my 7-day plan",
 *   two quiet doors (My subjects, Talk to Dhi) and three ready chapters to
 *   try Dhi on. No numbers, no sample progress.
 * - A plan exists: "Today" with today's small sessions (each with Start),
 *   the 7-day strip during the trial, a gentle "move missed sessions" note,
 *   the week-1 report when the trial ends, and the doors.
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { announce, api } from "@/components/app/api";
import type { Calendar, CalendarItem } from "@/components/app/calendar";
import { DhiMark, Icon, type IconName } from "@/components/app/marks";
import { ACTIVITY_LABEL, StepIcon } from "@/components/app/ui";

type Me = { user: { name: string; callName: string | null } };
type Sample = { id: string; subject: string; title: string; classLevel: string; blurb: string; topics: number; color: string; soft: string; emoji: string };

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function HomeScreen() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [calendar, setCalendar] = useState<Calendar | null>(null);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  function load() {
    void api<Calendar>("/api/v1/calendar").then(setCalendar).catch(() => undefined);
  }

  useEffect(() => {
    void api<Me>("/api/v1/me").then(setMe).catch(() => undefined);
    void api<Sample[]>("/api/v1/samples").then(setSamples).catch(() => undefined);
    load();
  }, []);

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

  async function trySample(id: string) {
    setBusy(id);
    try {
      const tried = await api<{ id: string }>(`/api/v1/samples/${id}/try`, { method: "POST" });
      router.push(`/app/courses/${tried.id}`);
    } catch (reason) {
      announce(reason instanceof Error ? reason.message : "Could not open it");
      setBusy(null);
    }
  }

  async function roll() {
    await api("/api/v1/calendar/roll", { method: "POST" });
    announce("Moved to today. Fresh start.");
    load();
  }

  const name = me?.user.callName ?? me?.user.name ?? "";
  const today = calendar ? (calendar.days.find((day) => day.date === calendar.today)?.items ?? []) : [];
  const upcoming = calendar?.days.find((day) => day.date > calendar.today);
  const left = today.filter((item) => item.status !== "done");
  const planned = calendar?.hasPlan ?? false;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 pb-12 pt-2 sm:px-8">
      <header className="rise-in">
        <p className="text-sm font-semibold text-fg-3">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="mt-1.5 text-[32px] font-extrabold leading-tight tracking-tight sm:text-[38px]">
          {greeting()}{name ? `, ${name}` : ""}
        </h1>
        <p className="mt-1.5 text-[16px] font-medium text-fg-2">
          {!calendar ? " " : !planned ? "Let's make studying feel lighter, one small step at a time." : left.length === 0 && today.length > 0 ? "Today's done. Proud of you. Rest well." : left.length > 0 ? `${left.length} small session${left.length === 1 ? "" : "s"} today. Let's go.` : "Nothing planned today. A free day is part of the plan."}
        </p>
      </header>

      {!calendar ? (
        <div className="neu h-56 animate-pulse rounded-[32px]" />
      ) : !planned ? (
        <>
          <section className="rise-in neu relative overflow-hidden rounded-[32px] p-7 sm:p-9" style={{ animationDelay: "60ms" }}>
            <span className="inline-flex items-center gap-2 rounded-full bg-sun-soft px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-ink">
              <Icon name="spark" className="size-3.5" /> Start here
            </span>
            <h2 className="mt-4 max-w-md text-[26px] font-extrabold leading-tight tracking-tight sm:text-[30px]">7 days with Dhi, one subject</h2>
            <p className="mt-2 max-w-md text-[15px] leading-relaxed text-fg-2">Small daily sessions, a test at the end of the week, and Dhi learns how you study. Then we plan the rest together.</p>
            <Link href="/app/plan/start" className="sun-key mt-6 inline-flex h-14 items-center gap-2 rounded-2xl px-7 text-base font-extrabold">
              Start my 7-day plan <Icon name="arrow" className="size-5" />
            </Link>
            <span className="float-soft absolute -right-4 -top-2 hidden sm:block">
              <span className="neu grid size-36 place-items-center rounded-[40px]">
                <DhiMark className="size-24" />
              </span>
            </span>
          </section>

          <section aria-label="More" className="rise-in grid grid-cols-2 gap-4" style={{ animationDelay: "120ms" }}>
            <Door icon="book" title="My subjects" sub="Keep every chapter's notes in its place" href="/app/subjects" />
            <Door icon="chat" title="Talk to Dhi" sub="Doubts, stress, or just where to begin" href="/app/dhi" />
          </section>

          {samples.length > 0 ? (
            <section aria-labelledby="try-title" className="rise-in space-y-3" style={{ animationDelay: "180ms" }}>
              <div>
                <h2 id="try-title" className="text-lg font-extrabold">No notes handy? Try Dhi on a ready chapter</h2>
                <p className="text-sm text-fg-3">See how Dhi teaches before you upload anything.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {samples.map((sample) => (
                  <button key={sample.id} type="button" disabled={busy === sample.id} onClick={() => void trySample(sample.id)} className="neu-key flex flex-col items-start rounded-[26px] p-5 text-left disabled:opacity-60">
                    <span className="grid size-11 place-items-center rounded-2xl text-base font-extrabold" style={{ background: sample.soft, color: sample.color }}>{sample.emoji}</span>
                    <span className="mt-3 text-xs font-bold uppercase tracking-wider" style={{ color: sample.color }}>{sample.subject} · {sample.classLevel}</span>
                    <span className="mt-1 text-[16px] font-extrabold leading-snug">{sample.title}</span>
                    <span className="mt-1.5 text-[13px] leading-snug text-fg-3">{busy === sample.id ? "Opening…" : sample.blurb}</span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : (
        <>
          {calendar.trial?.finished ? (
            <Link href="/app/plan/all" className="rise-in neu-key flex items-center gap-4 rounded-[28px] p-5">
              <span className="grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-[#ffd56b] to-[#f5a91f]"><Icon name="trophy" className="size-7 text-[#3a2a05]" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-extrabold">Your first week is done</span>
                <span className="block text-sm text-fg-2">See what Dhi learned about you, then plan all your subjects.</span>
              </span>
              <Icon name="arrow" className="size-5 text-fg-3" />
            </Link>
          ) : null}

          <section aria-labelledby="today-title" className="rise-in neu rounded-[32px] p-5 sm:p-7" style={{ animationDelay: "60ms" }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="today-title" className="text-xl font-extrabold">Today</h2>
              {calendar.trial && !calendar.trial.finished ? (
                <span className="flex items-center gap-2 text-sm font-bold text-fg-3">
                  Day {calendar.trial.day} of 7
                  <span className="flex gap-1">
                    {Array.from({ length: 7 }, (_, index) => (
                      <span key={index} className={`size-2.5 rounded-full ${index < calendar.trial!.day ? "bg-sun" : "neu-in-sm"}`} />
                    ))}
                  </span>
                </span>
              ) : calendar.roadmap ? (
                <span className="text-sm font-bold text-fg-3">{calendar.roadmap.daysLeft} days {calendar.roadmap.mode === "exam" ? "to your exam" : "left in this plan"}</span>
              ) : null}
            </div>
            {today.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-chip px-4 py-4 text-[15px] font-semibold text-fg-3">
                Free day. {upcoming ? `Next up ${new Date(`${upcoming.date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" })}: ${upcoming.items[0]?.title.replace(/^[^·]+·\s*/, "")}.` : ""}
              </p>
            ) : (
              <ul className="mt-5 space-y-3">
                {today.map((item, index) => (
                  <li key={item.taskId} className="msg-in" style={{ animationDelay: `${index * 60}ms` }}>
                    <div className={`flex items-center gap-4 rounded-2xl p-3.5 ${item.status === "done" ? "neu-in-sm" : "neu-sm"}`}>
                      <span className="grid size-12 shrink-0 place-items-center rounded-2xl" style={{ background: item.soft, color: item.color }}>
                        {item.status === "done" ? <Icon name="tick" className="star-pop size-5" /> : <StepIcon step={item.activity === "flashcards" ? "cards" : item.activity === "quiz" ? "test" : item.activity === "learn" ? "learn" : "exam"} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate font-extrabold ${item.status === "done" ? "text-fg-3 line-through decoration-2" : ""}`}>{item.title.replace(/^[^·]+·\s*/, "")}</span>
                        <span className="block truncate text-sm font-medium text-fg-3">{ACTIVITY_LABEL[item.activity]} · {item.subject} · {item.durationMin} min</span>
                      </span>
                      {item.status !== "done" ? (
                        <button type="button" disabled={busy === item.taskId} onClick={() => void start(item)} className={`${left[0]?.taskId === item.taskId ? "sun-key" : "neu-key"} h-11 shrink-0 rounded-xl px-5 text-sm font-extrabold disabled:opacity-50`}>
                          {busy === item.taskId ? "…" : "Start"}
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {calendar.missed > 0 ? (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-sun-soft/70 px-4 py-3">
                <p className="min-w-0 flex-1 text-sm font-semibold text-amber-ink">{calendar.missed} session{calendar.missed === 1 ? "" : "s"} from earlier are waiting. No stress, we&apos;ll shift them.</p>
                <button type="button" onClick={() => void roll()} className="neu-key h-9 rounded-xl px-3.5 text-xs font-extrabold">Move to today</button>
              </div>
            ) : null}
          </section>

          <section aria-label="More" className="rise-in grid grid-cols-2 gap-4 sm:grid-cols-4" style={{ animationDelay: "120ms" }}>
            <Door icon="calendar" title="My calendar" sub="The whole plan" href="/app/calendar" />
            <Door icon="book" title="My subjects" sub="Chapters & notes" href="/app/subjects" />
            <Door icon="page" title="Prepared notes" sub="Your finished chapters" href="/app/notes" />
            <Door icon="chat" title="Talk to Dhi" sub="Doubts or stress" href="/app/dhi" />
          </section>
        </>
      )}
    </div>
  );
}

function Door({ icon, title, sub, href }: { icon: IconName; title: string; sub: string; href: string }) {
  return (
    <Link href={href} className="neu-key group flex min-h-[150px] flex-col items-start rounded-[28px] p-5">
      <span className="neu-in-sm grid size-12 place-items-center rounded-[18px] text-fg-2 transition-colors group-hover:text-sun-deep">
        <Icon name={icon} className="size-5" />
      </span>
      <span className="mt-4 block text-[16px] font-extrabold leading-tight">{title}</span>
      <span className="mt-1 block text-[13px] font-medium leading-snug text-fg-3">{sub}</span>
    </Link>
  );
}
