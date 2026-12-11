/**
 * Adaptive placement check.
 *
 * Responsibility: full-screen diagnostic. A–D choices, keys 1–4, and
 * "I don't know". Feedback is instant and cites the PDF page. The server
 * stops the set once confidence is high (between 3 and 5).
 *
 * Input: course id. Calls start and answer on `/api/v1/courses/:id/placement`.
 */
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { announce, api, refreshShell } from "@/components/app/api";
import { Icon } from "@/components/app/marks";
import { useSource } from "@/components/app/source";
import { ReportQuestion } from "@/components/app/report";

type Question = {
  id: string;
  conceptTitle: string;
  prompt: string;
  choices: string[];
  index: number;
  total: number;
};

type Feedback = {
  correct: boolean;
  explanation: string;
  mixUp?: string | null;
  page: number | null;
  documentId: string | null;
  documentTitle: string | null;
};

type View = {
  attemptId: string;
  finished: boolean;
  question: Question | null;
  feedback: Feedback | null;
  result: {
    correct: number;
    asked: number;
    xp: number;
    levelUp: { from: number; to: number } | null;
    topics: { id: string; title: string; solid: number }[];
  } | null;
};

export function PlacementCheck({ courseId }: { courseId: string }) {
  const openSource = useSource();
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [picked, setPicked] = useState<number | "unknown" | null>(null);
  const [stood, setStood] = useState(false);
  const [held, setHeld] = useState<Question | null>(null);

  useEffect(() => {
    let cancelled = false;
    void api<View>(`/api/v1/courses/${courseId}/placement/start`, { method: "POST" })
      .then((row) => {
        if (!cancelled) setView(row);
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  async function answer(choice: number | "unknown") {
    if (!view || pending || view.feedback || !view.question) return;
    setPending(true);
    setPicked(choice);
    setHeld(view.question);
    try {
      const next = await api<View>(`/api/v1/courses/${courseId}/placement/answer`, {
        method: "POST",
        body: JSON.stringify({ attemptId: view.attemptId, questionId: view.question.id, choice }),
      });
      setView(next);
      if (next.result?.levelUp) announce(`Level ${next.result.levelUp.to}`);
      if (next.finished) refreshShell();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not record that answer");
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!view?.question || view.feedback) return;
      if (event.key >= "1" && event.key <= "4") {
        const index = Number(event.key) - 1;
        if (index < (view.question.choices.length ?? 0)) void answer(index);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (error) return <p className="p-6 text-sm text-danger">{error}</p>;
  if (!view) return <p className="p-6 text-sm font-bold text-fg-3">Starting the check…</p>;

  if (view.finished && view.result && stood) {
    const result = view.result;
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-4 py-10">
        <span className="msg-in w-fit rounded-full bg-sun-soft px-3.5 py-1.5 text-sm font-black text-amber-ink">+{result.xp} XP</span>
        <h1 className="mt-2 text-[32px] font-black tracking-tight">Here is where you stand</h1>
        <p className="mt-2 text-lg font-bold text-fg-2">{result.correct} of {result.asked} correct. Dhi will plan around your weak spots.</p>
        <ul className="mt-6 space-y-4 rounded-3xl border border-hairline bg-surface p-6">
          {result.topics.map((topic) => (
            <li key={topic.id}>
              <div className="mb-1.5 flex justify-between text-[15px] font-black">
                <span className="truncate pr-3">{topic.title}</span>
                <span>{topic.solid}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-chip">
                <div className={`bar-fill h-full rounded-full ${topic.solid >= 80 ? "bg-mint" : topic.solid > 0 ? "bg-[#f2a900]" : "bg-clay"}`} style={{ width: `${Math.max(3, topic.solid)}%` }} />
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap gap-2">
          <Link href={`/app/plans/new?course=${courseId}`} className="press inline-flex h-12 items-center rounded-2xl bg-sun px-6 text-sm font-black text-fg shadow-[0_4px_0_var(--color-sun-deep)]">Build my study plan</Link>
          <Link href={`/app/courses/${courseId}`} className="press inline-flex h-12 items-center rounded-2xl bg-chip px-5 text-sm font-black">Back to course</Link>
        </div>
      </div>
    );
  }

  const question = view.feedback && held ? held : view.question;
  if (!question) return <p className="p-6">No question left.</p>;
  const feedback = view.feedback;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 py-6">
      <div className="flex items-center gap-3">
        <Link href={`/app/courses/${courseId}`} className="grid size-11 place-items-center rounded-2xl border border-hairline bg-surface text-fg-2 hover:bg-chip" aria-label="Close check"><Icon name="close" /></Link>
        <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-hairline">
          <div className="h-full rounded-full bg-mint transition-all duration-500" style={{ width: `${(question.index / question.total) * 100}%` }} />
        </div>
        <span className="text-sm font-black text-fg-3">{question.index}/{question.total}</span>
      </div>
      <p className="mt-8 inline-flex w-fit rounded-full bg-sun-soft px-3 py-1.5 text-xs font-black uppercase tracking-wide text-amber-ink">{question.conceptTitle}</p>
      <h1 data-testid="probe-question" className="mt-4 text-[24px] font-black leading-snug sm:text-[26px]">{question.prompt}</h1>
      <ul className="mt-6 space-y-3">
        {question.choices.map((choice, index) => {
          const letter = String.fromCharCode(65 + index);
          const selected = picked === index;
          return (
            <li key={choice}>
              <button
                type="button"
                disabled={Boolean(feedback) || pending}
                className={`group flex w-full items-start gap-4 rounded-2xl border-2 px-5 py-4 text-left text-base font-bold transition-all ${selected ? "border-indigo bg-indigo-soft" : "border-hairline bg-surface hover:-translate-y-0.5 hover:border-indigo"}`}
                onClick={() => void answer(index)}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-chip text-sm font-black text-fg-2 group-hover:bg-indigo-soft group-hover:text-indigo">{letter}</span>
                <span className="min-w-0 flex-1 break-words pt-0.5">{choice}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex min-h-8 items-center justify-between gap-3">
        <button type="button" className="text-sm font-black text-fg-3 underline-offset-4 hover:text-fg hover:underline disabled:opacity-40" disabled={Boolean(feedback) || pending} onClick={() => void answer("unknown")}>
          I don&apos;t know yet
        </button>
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
            <button
              type="button"
              data-testid="citation-chip"
              className="mt-3 rounded-full bg-surface px-3.5 py-2 text-[13px] font-black text-fg"
              onClick={() => openSource({ documentId: feedback.documentId!, page: feedback.page!, title: feedback.documentTitle ?? undefined })}
            >
              {feedback.documentTitle ?? "Notes"} · p. {feedback.page}
            </button>
          ) : null}
          <button
            type="button"
            className="press mt-4 block h-12 rounded-2xl bg-fg px-6 text-sm font-black text-white"
            onClick={() => {
              if (view.finished) {
                setStood(true);
                return;
              }
              setPicked(null);
              setHeld(null);
              setView((current) => (current ? { ...current, feedback: null } : current));
            }}
          >
            Continue
          </button>
        </div>
      ) : null}
    </div>
  );
}
