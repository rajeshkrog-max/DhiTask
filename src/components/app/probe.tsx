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
import { useSource } from "@/components/app/source";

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

  if (error) return <p className="p-6 text-sm text-red-300">{error}</p>;
  if (!view) return <p className="p-6 text-sm text-white/50">Starting the check…</p>;

  if (view.finished && view.result && stood) {
    const result = view.result;
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-4 py-10">
        <p className="text-sm font-bold text-[#f5c518]">+{result.xp} XP</p>
        <h1 className="mt-2 font-serif text-4xl tracking-tight">Here is where you stand</h1>
        <p className="mt-2 text-white/60">{result.correct} of {result.asked} correct</p>
        <ul className="mt-6 space-y-3">
          {result.topics.map((topic) => (
            <li key={topic.id}>
              <div className="mb-1 flex justify-between text-sm font-bold">
                <span className="truncate pr-3">{topic.title}</span>
                <span>{topic.solid}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-[#f5c518]" style={{ width: `${topic.solid}%` }} />
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap gap-2">
          <Link href={`/app/courses/${courseId}`} className="rounded-full bg-white px-4 py-2 text-sm font-extrabold text-black">Create material</Link>
          <Link href={`/app/courses/${courseId}`} className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold">Back to course</Link>
        </div>
      </div>
    );
  }

  const question = view.feedback && held ? held : view.question;
  if (!question) return <p className="p-6">No question left.</p>;
  const feedback = view.feedback;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 py-4">
      <div className="flex items-center gap-3">
        <Link href={`/app/courses/${courseId}`} className="grid size-9 place-items-center rounded-full bg-white/10" aria-label="Close check">✕</Link>
        <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-[#f5c518]" style={{ width: `${(question.index / question.total) * 100}%` }} />
        </div>
        <span className="text-xs font-bold text-white/60">{question.index} of {question.total}</span>
      </div>
      <p className="mt-6 inline-flex w-fit rounded-full bg-white/10 px-3 py-1 text-xs font-bold">{question.conceptTitle}</p>
      <h1 data-testid="probe-question" className="mt-4 text-xl font-extrabold leading-snug sm:text-2xl">{question.prompt}</h1>
      <ul className="mt-6 space-y-2">
        {question.choices.map((choice, index) => {
          const letter = String.fromCharCode(65 + index);
          const selected = picked === index;
          return (
            <li key={choice}>
              <button
                type="button"
                disabled={Boolean(feedback) || pending}
                className={`flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-semibold ${selected ? "border-white bg-white/10" : "border-white/10 bg-[#1c1c1c]"}`}
                onClick={() => void answer(index)}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/10 text-xs">{letter}</span>
                <span className="min-w-0 flex-1 break-words">{choice}</span>
                <span className="text-xs text-white/35">{index + 1}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="mt-4 self-start text-sm font-bold text-white/60 underline" disabled={Boolean(feedback) || pending} onClick={() => void answer("unknown")}>
        I don&apos;t know
      </button>
      {feedback ? (
        <div className={`mt-auto rounded-3xl p-4 ${feedback.correct ? "bg-[#143024]" : "bg-[#3a1616]"}`}>
          <p className="text-sm font-extrabold">{feedback.correct ? "Correct" : "Not quite"}</p>
          <p className="mt-1 text-sm leading-relaxed text-white/80">{feedback.explanation}</p>
          {feedback.documentId && feedback.page ? (
            <button
              type="button"
              data-testid="citation-chip"
              className="mt-3 rounded-full bg-black/30 px-3 py-1 text-xs font-bold text-[#f0a020]"
              onClick={() => openSource({ documentId: feedback.documentId!, page: feedback.page!, title: feedback.documentTitle ?? undefined })}
            >
              {feedback.documentTitle ?? "Notes"} · p. {feedback.page}
            </button>
          ) : null}
          <button
            type="button"
            className="mt-4 h-10 rounded-full bg-white px-4 text-sm font-extrabold text-black"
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
