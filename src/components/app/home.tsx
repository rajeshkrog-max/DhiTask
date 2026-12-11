/**
 * Home (`/app`).
 *
 * Responsibility: a calm start. A greeting by the name Dhi was told, the
 * soft upload panel in the middle, four doors (plan your study, 2-minute
 * explainer, your notes, ask Dhi), then "continue where you left off" and
 * the courses. Numbers like XP and usage live on the profile page.
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { announce, api } from "@/components/app/api";
import { Icon, SolidRing, type IconName } from "@/components/app/marks";
import { UploadPanel } from "@/components/app/upload-panel";

type Me = { user: { name: string; callName: string | null } };

type Course = { id: string; title: string; examTrack: string; examDate?: string; examLabel: string; solid: number; topicCount: number };

type Mission = { courseId: string; courseTitle: string; examLabel: string; topic: { id: string; title: string; solid: number } | null };

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const NUDGES = [
  "What are we learning today?",
  "One small topic today beats ten tomorrow.",
  "Drop a chapter and I'll turn it into a plan.",
  "Ready when you are.",
];

export function HomeScreen() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [mission, setMission] = useState<Mission | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api<Me>("/api/v1/me").then(setMe).catch(() => undefined);
    void api<Course[]>("/api/v1/courses")
      .then(async (rows) => {
        setCourses(rows);
        const soonest = [...rows].sort((a, b) => (a.examDate ?? "9999").localeCompare(b.examDate ?? "9999"))[0];
        if (!soonest) return;
        const map = await api<{ weakest: Mission["topic"] }>(`/api/v1/courses/${soonest.id}/map`);
        setMission({ courseId: soonest.id, courseTitle: soonest.title, examLabel: soonest.examLabel, topic: map.weakest });
      })
      .catch(() => setCourses([]));
  }, []);

  async function openTopic(stage: "cards" | "chat") {
    if (!mission?.topic) {
      announce("Upload your notes first, so Dhi can teach from them.");
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const opened = await api<{ sessionId: string }>("/api/v1/dhi/sessions", { method: "POST", body: JSON.stringify({ conceptId: mission.topic.id, stage }) });
      router.push(`/app/courses/${mission.courseId}/session/${opened.sessionId}`);
    } catch (reason) {
      announce(reason instanceof Error ? reason.message : "Could not open Dhi");
      setBusy(false);
    }
  }

  const nudge = NUDGES[new Date().getDate() % NUDGES.length];
  const name = me?.user.callName ?? me?.user.name ?? "";
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="mx-auto w-full max-w-4xl space-y-9 px-4 pb-12 pt-2 sm:px-8">
      <header className="rise-in text-center">
        <p className="text-sm font-semibold text-fg-3">{today}</p>
        <h1 className="mt-2 text-[32px] font-extrabold leading-tight tracking-tight sm:text-[40px]">
          {greeting()}{name ? `, ${name}` : ""}
        </h1>
        <p className="mt-2 text-[16px] font-medium text-fg-2">{nudge}</p>
      </header>

      <section aria-label="Upload notes" className="rise-in mx-auto max-w-2xl" style={{ animationDelay: "60ms" }}>
        <UploadPanel compact />
      </section>

      <section aria-label="What do you want to do?" className="rise-in grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-5" style={{ animationDelay: "120ms" }}>
        <Door icon="calendar" title="Plan your study" sub="A day-by-day plan to your exam" href="/app/plans/new" />
        <Door icon="video" title="Explain in 2 min" sub="Short video on any topic" soon onClick={() => announce("2-minute explainer videos are coming next.")} />
        <Door icon="book" title="Your notes" sub={courses ? `${courses.length} course${courses.length === 1 ? "" : "s"}` : "Your courses"} href="/app/courses" />
        <Door icon="chat" title="Ask Dhi" sub={mission?.topic ? `About ${mission.topic.title}` : "Doubts from your notes"} onClick={() => void openTopic("chat")} />
      </section>

      {mission?.topic ? (
        <section aria-labelledby="continue-title" className="rise-in" style={{ animationDelay: "180ms" }}>
          <h2 id="continue-title" className="mb-3 text-lg font-extrabold">Pick up where you left off</h2>
          <div className="neu flex flex-col gap-5 rounded-[28px] p-5 sm:flex-row sm:items-center sm:p-6">
            <span className="neu-in grid size-[76px] shrink-0 place-items-center rounded-full">
              <SolidRing value={mission.topic.solid} size={60} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-sun-deep">Your weakest topic</p>
              <h3 className="mt-1 text-[20px] font-extrabold leading-snug">{mission.topic.title}</h3>
              <p className="mt-0.5 truncate text-sm font-medium text-fg-3">{mission.courseTitle} · {mission.examLabel}</p>
            </div>
            <button type="button" disabled={busy} onClick={() => void openTopic("cards")} className="sun-key inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl px-6 text-[15px] font-extrabold disabled:opacity-60">
              <Icon name="play" className="size-4" /> {busy ? "Opening…" : "Start"}
            </button>
          </div>
        </section>
      ) : null}

      {courses && courses.length > 0 ? (
        <section aria-labelledby="courses-title" className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 id="courses-title" className="text-lg font-extrabold">Your courses</h2>
            <Link href="/app/courses" className="text-sm font-bold text-indigo">See all</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {courses.slice(0, 4).map((course) => (
              <Link key={course.id} href={`/app/courses/${course.id}`} className="neu group flex items-center gap-4 rounded-[24px] p-4 transition-transform hover:-translate-y-0.5">
                <SolidRing value={course.solid} size={52} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-extrabold group-hover:text-indigo">{course.title}</span>
                  <span className="mt-0.5 block truncate text-sm font-medium text-fg-3">{course.examTrack.toUpperCase()} · {course.topicCount} topics · {course.examLabel}</span>
                </span>
                <Icon name="arrow" className="size-5 shrink-0 text-fg-3" />
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Door({ icon, title, sub, href, onClick, soon }: { icon: IconName; title: string; sub: string; href?: string; onClick?: () => void; soon?: boolean }) {
  const body: ReactNode = (
    <>
      <span className="neu-in-sm grid size-14 place-items-center rounded-[20px] text-fg-2 transition-colors group-hover:text-sun-deep">
        <Icon name={icon} className="size-6" />
      </span>
      <span className="mt-4 block text-[16px] font-extrabold leading-tight">{title}</span>
      <span className="mt-1 block text-[13px] font-medium leading-snug text-fg-3">{sub}</span>
      {soon ? <span className="absolute right-4 top-4 rounded-full bg-sun-soft px-2 py-0.5 text-[11px] font-bold text-amber-ink">Soon</span> : null}
    </>
  );
  const className = "neu-key group relative flex min-h-[168px] flex-col items-start rounded-[28px] p-5 text-left";
  return href ? (
    <Link href={href} className={className}>{body}</Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>{body}</button>
  );
}

