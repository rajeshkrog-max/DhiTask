/**
 * The chapter page (`/app/courses/[id]`; in the app a course is a chapter).
 *
 * One clear "Up next" button, then the chapter as a path of micro-topics,
 * each with its three steps: Learn with Dhi → Flashcards → Test. Strong and
 * weak points appear only after the first test (no labels before any study).
 * When every topic is tested the chapter is prepared: confetti, and the
 * student's personal notes open from here (docs/PRODUCT_FLOW.md §5–7).
 * Reads `GET /api/v1/chapters/:id`; steps start via `POST …/step`.
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { announce, api } from "@/components/app/api";
import { Icon, SolidRing } from "@/components/app/marks";
import { Celebrate, StepIcon, SubjectChip } from "@/components/app/ui";
import { UploadPanel } from "@/components/app/upload-panel";

type Step = "learn" | "cards" | "test";
type Topic = {
  id: string;
  title: string;
  summary: string;
  page: number | null;
  solid: number;
  state: "new" | "learning" | "weak" | "strong";
  steps: { learn: boolean; cards: boolean; test: { done: boolean; score: number | null } };
};
type Chapter = {
  id: string;
  title: string;
  subject: string;
  color: string;
  soft: string;
  status: "planned" | "active" | "prepared";
  sample: boolean;
  files: { id: string; title: string; pages: number | null }[];
  topics: Topic[];
  checked: boolean;
  strong: string[];
  weak: string[];
  progress: number;
  stepsDone: number;
  stepsTotal: number;
  next: { conceptId: string; topic: string; step: Step } | null;
  hasNotes: boolean;
};

const STEP_LABEL: Record<Step, string> = { learn: "Learn with Dhi", cards: "Flashcards", test: "Test" };

export function ChapterScreen({ courseId }: { courseId: string }) {
  const router = useRouter();
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  function load() {
    void api<Chapter>(`/api/v1/chapters/${courseId}`)
      .then((row) => {
        setChapter(row);
        if (row.status === "prepared") {
          try {
            const key = `dhirise:celebrated:${row.id}`;
            if (!window.sessionStorage.getItem(key) && !window.localStorage.getItem(key)) {
              setCelebrate(true);
              window.localStorage.setItem(key, "1");
            }
          } catch {
            /* storage can be unavailable; skip the moment */
          }
        }
      })
      .catch((reason: Error) => setError(reason.message));
  }

  useEffect(load, [courseId]);

  async function open(conceptId: string, step: Step) {
    setBusy(`${conceptId}:${step}`);
    try {
      const opened = await api<{ href: string }>(`/api/v1/chapters/${courseId}/step`, { method: "POST", body: JSON.stringify({ conceptId, step }) });
      router.push(opened.href);
    } catch (reason) {
      announce(reason instanceof Error ? reason.message : "Could not open it");
      setBusy(null);
    }
  }

  if (error) return <p className="mx-auto mt-10 max-w-lg rounded-2xl bg-danger-soft px-5 py-4 text-center font-semibold text-danger">{error}</p>;
  if (!chapter) return <div className="mx-auto w-full max-w-4xl space-y-5 px-4 sm:px-8"><div className="neu h-40 animate-pulse rounded-[32px]" /><div className="neu h-72 animate-pulse rounded-[32px]" /></div>;

  const planned = chapter.topics.length === 0;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-14 pt-2 sm:px-8">
      {celebrate ? (
        <Celebrate
          title="Chapter prepared!"
          line={`You finished every topic in ${chapter.title}. Dhi has written your personal notes, with your mix-ups fixed.`}
          action="Read my notes"
          onAction={() => router.push(`/app/notes/${chapter.id}`)}
          onClose={() => setCelebrate(false)}
        />
      ) : null}

      <Link href={`/app/subjects/${encodeURIComponent(chapter.subject)}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-fg-3 hover:text-fg"><Icon name="back" className="size-4" /> {chapter.subject}</Link>

      <header className="rise-in neu mt-3 flex flex-col gap-6 rounded-[32px] p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <SubjectChip name={chapter.subject} color={chapter.color} />
            {chapter.sample ? <span className="rounded-full bg-sun-soft px-2.5 py-1 text-xs font-bold text-amber-ink">Ready chapter</span> : null}
            {chapter.status === "prepared" ? <span className="rounded-full bg-mint-soft px-2.5 py-1 text-xs font-bold text-mint-ink">Prepared</span> : null}
          </div>
          <h1 className="mt-3 text-[28px] font-extrabold leading-tight tracking-tight sm:text-[32px]">{chapter.title}</h1>
          {planned ? (
            <p className="mt-2 text-[15px] text-fg-2">Add this chapter&apos;s notes and Dhi will break it into small topics.</p>
          ) : chapter.status === "prepared" ? (
            <p className="mt-2 text-[15px] text-fg-2">Every topic done. Your personal notes are ready.</p>
          ) : (
            <p className="mt-2 text-[15px] text-fg-2">{chapter.topics.length} small topics · {chapter.stepsDone} of {chapter.stepsTotal} steps done</p>
          )}
          {chapter.status === "prepared" ? (
            <Link href={`/app/notes/${chapter.id}`} className="sun-key mt-5 inline-flex h-13 items-center gap-2 rounded-2xl px-6 py-3.5 text-[15px] font-extrabold">
              <Icon name="page" className="size-5" /> Read my notes
            </Link>
          ) : chapter.next ? (
            <button type="button" disabled={busy !== null} onClick={() => void open(chapter.next!.conceptId, chapter.next!.step)} className="sun-key mt-5 inline-flex min-h-13 max-w-full items-center gap-2.5 rounded-2xl px-6 py-3.5 text-left text-[15px] font-extrabold disabled:opacity-60">
              <Icon name="play" className="size-4 shrink-0" />
              <span className="truncate">Up next: {STEP_LABEL[chapter.next.step]} · {chapter.next.topic}</span>
            </button>
          ) : null}
        </div>
        {!planned ? (
          <span className="neu-in grid size-[132px] shrink-0 place-items-center self-center rounded-full">
            <SolidRing value={chapter.progress} size={108} />
          </span>
        ) : null}
      </header>

      {planned ? (
        <section className="rise-in mt-6">
          <UploadPanel courseId={chapter.id} onDone={() => load()} />
        </section>
      ) : null}

      {chapter.checked && (chapter.strong.length > 0 || chapter.weak.length > 0) ? (
        <section aria-label="Strong and weak points" className="rise-in mt-6 grid gap-4 sm:grid-cols-2">
          <div className="neu rounded-[26px] p-5">
            <p className="flex items-center gap-2 text-sm font-extrabold text-mint-ink"><span className="grid size-7 place-items-center rounded-lg bg-mint-soft"><Icon name="tick" className="size-4" /></span> Strong</p>
            <ul className="mt-3 space-y-1.5">{chapter.strong.length ? chapter.strong.map((title) => <li key={title} className="text-[15px] font-semibold">{title}</li>) : <li className="text-sm text-fg-3">Keep going, it will fill up.</li>}</ul>
          </div>
          <div className="neu rounded-[26px] p-5">
            <p className="flex items-center gap-2 text-sm font-extrabold text-clay-ink"><span className="grid size-7 place-items-center rounded-lg bg-clay-soft"><Icon name="flag" className="size-4" /></span> Needs another look</p>
            <ul className="mt-3 space-y-1.5">{chapter.weak.length ? chapter.weak.map((title) => <li key={title} className="text-[15px] font-semibold">{title}</li>) : <li className="text-sm text-fg-3">Nothing weak right now.</li>}</ul>
          </div>
        </section>
      ) : null}

      {!planned ? (
        <section aria-labelledby="path-title" className="mt-8">
          <h2 id="path-title" className="text-lg font-extrabold">Your path through this chapter</h2>
          <ol className="relative mt-5 space-y-5 before:absolute before:bottom-6 before:left-[27px] before:top-6 before:w-[3px] before:rounded-full before:bg-hairline-strong/60">
            {chapter.topics.map((topic, index) => {
              const done = topic.steps.learn && topic.steps.cards && topic.steps.test.done;
              const current = chapter.next?.conceptId === topic.id;
              return (
                <li key={topic.id} className="pop-in relative flex gap-4" style={{ animationDelay: `${index * 80}ms` }}>
                  <span
                    className={`relative z-10 grid size-14 shrink-0 place-items-center rounded-full text-lg font-extrabold ${done ? "text-white" : current ? "bg-sun text-fg" : "neu-sm text-fg-2"} ${current ? "today-glow" : ""}`}
                    style={done ? { background: topic.state === "weak" ? "var(--color-clay)" : "var(--color-mint)" } : undefined}
                  >
                    {done ? <Icon name="tick" className="size-6" /> : index + 1}
                  </span>
                  <div className={`min-w-0 flex-1 rounded-[24px] p-5 ${current ? "neu" : "neu-sm"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-[17px] font-extrabold leading-snug">{topic.title}</h3>
                      {topic.state === "weak" ? <span className="rounded-full bg-clay-soft px-2.5 py-0.5 text-[11px] font-extrabold text-clay-ink">Needs another look</span> : topic.state === "strong" ? <span className="rounded-full bg-mint-soft px-2.5 py-0.5 text-[11px] font-extrabold text-mint-ink">Strong</span> : null}
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-fg-2">{topic.summary}</p>
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      {(["learn", "cards", "test"] as Step[]).map((step) => {
                        const isDone = step === "test" ? topic.steps.test.done : topic.steps[step];
                        const key = `${topic.id}:${step}`;
                        return (
                          <button
                            key={step}
                            type="button"
                            disabled={busy !== null}
                            onClick={() => void open(topic.id, step)}
                            className={`flex min-h-12 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-extrabold sm:text-sm ${isDone ? "neu-in-sm text-mint-ink" : current && chapter.next?.step === step ? "sun-key" : "neu-key text-fg-2"}`}
                          >
                            {isDone ? <Icon name="tick" className="size-4" /> : <StepIcon step={step} />}
                            <span className="truncate">{busy === key ? "Opening…" : step === "learn" ? "Learn" : step === "cards" ? "Cards" : topic.steps.test.score !== null ? `Test ${topic.steps.test.score}%` : "Test"}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      {!planned ? (
        <section aria-labelledby="files-title" className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="files-title" className="text-lg font-extrabold">Notes in this chapter</h2>
            <button type="button" aria-pressed={adding} onClick={() => setAdding((value) => !value)} className="neu-key inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold"><Icon name="plus" className="size-4" /> Add a file</button>
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {chapter.files.map((file) => (
              <li key={file.id} className="neu-sm flex items-center gap-3 rounded-2xl p-3.5">
                <span className="grid size-10 place-items-center rounded-xl" style={{ background: chapter.soft, color: chapter.color }}><Icon name="page" className="size-5" /></span>
                <span className="min-w-0"><span className="block truncate text-sm font-extrabold">{file.title}</span><span className="text-xs font-semibold text-fg-3">{file.pages ?? "?"} pages</span></span>
              </li>
            ))}
          </ul>
          {adding ? <div className="msg-in mt-4"><UploadPanel courseId={chapter.id} onDone={() => { setAdding(false); load(); }} /></div> : null}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={`/app/courses/${chapter.id}/exam`} className="neu-key inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold"><Icon name="trophy" className="size-4" /> Full chapter test</Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
