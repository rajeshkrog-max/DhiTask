/**
 * Material viewer.
 *
 * Flashcards match the verified binary deck: Space flips, Left is Wrong,
 * Right is Right. Missed cards come back once. Each grade posts to
 * `/api/v1/artifacts/:id/review`, which records a concept event.
 * Quizzes and study guides share this route.
 */
"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { announce, api, refreshShell } from "@/components/app/api";
import { useSource } from "@/components/app/source";

type Card = {
  id: string;
  front: string;
  back: string;
  testedConcept: string;
  sourcePage: number | null;
  documentId: string | null;
  documentTitle: string | null;
};

type Artifact = {
  id: string;
  kind: string;
  title: string;
  courseId: string;
  conceptTitle: string;
  guide: { heading: string; body: string; page: number | null }[] | null;
  cards: Card[];
  questions: { id: string; prompt: string; choices: string[] }[];
};

export function ArtifactView({ materialId }: { materialId: string }) {
  const params = useSearchParams();
  const [artifact, setArtifact] = useState<Artifact | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void api<Artifact>(`/api/v1/artifacts/${materialId}`)
      .then((row) => {
        if (!cancelled) setArtifact(row);
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [materialId]);

  if (error) return <p className="p-6 text-sm text-red-300">{error}</p>;
  if (!artifact) return <p className="p-6 text-sm text-white/50">Opening material…</p>;
  if (artifact.kind === "guide") return <Guide artifact={artifact} />;
  if (artifact.kind === "quiz") return <Quiz artifact={artifact} taskId={params.get("task")} />;
  return <Deck artifact={artifact} taskId={params.get("task")} />;
}

function Deck({ artifact, taskId }: { artifact: Artifact; taskId: string | null }) {
  const router = useRouter();
  const openSource = useSource();
  const cards = artifact.cards;
  const [order, setOrder] = useState(() => cards.map((_, index) => index));
  const [cursor, setCursor] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [phase, setPhase] = useState<"first" | "review" | "finished">("first");
  const [mistakes, setMistakes] = useState<number[]>([]);
  const [banner, setBanner] = useState<string | null>(null);

  const card = cards[order[cursor] ?? 0];

  function advance(wrongIndexes: number[]) {
    if (cursor + 1 < order.length) {
      setMistakes(wrongIndexes);
      setCursor((value) => value + 1);
      setFlipped(false);
      return;
    }
    if (phase === "first" && wrongIndexes.length > 0) {
      setBanner(`Let's go over your mistakes once more — ${wrongIndexes.length} card(s) come back`);
      setOrder(wrongIndexes);
      setMistakes([]);
      setCursor(0);
      setPhase("review");
      setFlipped(false);
      return;
    }
    setPhase("finished");
    setFlipped(false);
  }

  async function grade(right: boolean) {
    if (!card || phase === "finished") return;
    if (!flipped) {
      setFlipped(true);
      return;
    }
    const index = order[cursor] ?? 0;
    try {
      const result = await api<{ xpAwarded: number; levelUp: { to: number } | null; solid: number }>(`/api/v1/artifacts/${artifact.id}/review`, {
        method: "POST",
        body: JSON.stringify({ cardId: card.id, grade: right ? "right" : "wrong" }),
      });
      if (result.levelUp) announce(`Level ${result.levelUp.to}`);
      refreshShell();
    } catch (reason) {
      announce(reason instanceof Error ? reason.message : "Could not save that card");
    }
    const nextMistakes = !right && phase === "first" ? [...mistakes, index] : mistakes;
    advance(nextMistakes);
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.key === " ") {
        event.preventDefault();
        setFlipped((value) => !value);
      }
      if (event.key === "ArrowLeft") void grade(false);
      if (event.key === "ArrowRight") void grade(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function finishPlan() {
    if (!taskId) {
      router.push(`/app/courses/${artifact.courseId}`);
      return;
    }
    const result = await api<{ xpAwarded: number; levelUp: { to: number } | null }>(`/api/v1/dhi/artifacts/${taskId}/plan-session-done`, { method: "POST" });
    announce(result.levelUp ? `Level ${result.levelUp.to}` : `+${result.xpAwarded} XP`);
    refreshShell();
    router.push(`/app/courses/${artifact.courseId}/plan`);
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-4 py-4">
      <header className="flex items-center gap-3">
        <Link href={`/app/courses/${artifact.courseId}`} className="grid size-9 place-items-center rounded-full bg-white/10" aria-label="Close deck">✕</Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold">{artifact.title}</p>
          <p className="text-xs text-white/45">{phase === "finished" ? "Done" : `${Math.min(cursor + 1, order.length)} of ${order.length}`}</p>
        </div>
      </header>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-white/70" style={{ width: `${order.length === 0 ? 0 : (cursor / order.length) * 100}%` }} />
      </div>
      {banner ? <p className="mt-4 rounded-2xl bg-[#2a2414] px-3 py-2 text-sm font-semibold text-[#f5c518]">{banner}</p> : null}
      {phase === "finished" || !card ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <h1 className="font-serif text-4xl">Deck complete</h1>
          <p className="mt-2 text-white/60">{artifact.conceptTitle}</p>
          <button type="button" className="mt-6 h-11 rounded-full bg-white px-5 text-sm font-extrabold text-black" onClick={() => void finishPlan()}>
            {taskId ? "Mark session done" : "Back to course"}
          </button>
        </div>
      ) : (
        <>
          <button
            type="button"
            data-testid="flashcard"
            className="mt-6 flex min-h-[280px] flex-1 flex-col items-center justify-center rounded-3xl bg-[#1c1c1c] px-6 py-8 text-center"
            onClick={() => setFlipped((value) => !value)}
          >
            <p className="text-lg font-semibold leading-relaxed sm:text-xl">{flipped ? card.back : card.front}</p>
            {flipped ? (
              <div data-testid="card-back" className="mt-6">
                <p className="text-xs font-bold text-white/40">Tested Concept</p>
                <p className="mt-1 text-sm font-bold">{card.testedConcept}</p>
                {card.documentId && card.sourcePage ? (
                  <span
                    role="link"
                    data-testid="citation-chip"
                    className="mt-3 inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#f0a020]"
                    onClick={(event) => {
                      event.stopPropagation();
                      openSource({ documentId: card.documentId!, page: card.sourcePage!, title: card.documentTitle ?? undefined });
                    }}
                  >
                    {card.documentTitle ?? "Notes"} · p. {card.sourcePage}
                  </span>
                ) : null}
              </div>
            ) : (
              <p className="mt-6 text-xs text-white/40">Space flips · ← wrong · → right</p>
            )}
          </button>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button type="button" data-testid="wrong-button" className="h-12 rounded-full bg-[#e15b5b] text-sm font-extrabold" onClick={() => void grade(false)}>
              ✕ Wrong
            </button>
            <button type="button" data-testid="right-button" className="h-12 rounded-full bg-[#3c9a6a] text-sm font-extrabold" onClick={() => void grade(true)}>
              ✓ Right
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Guide({ artifact }: { artifact: Artifact }) {
  const openSource = useSource();
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <Link href={`/app/courses/${artifact.courseId}`} className="text-sm font-bold text-white/50">← Course</Link>
      <h1 className="mt-2 font-serif text-3xl">{artifact.title}</h1>
      <div className="mt-5 space-y-4">
        {(artifact.guide ?? []).map((section) => (
          <section key={section.heading} className="rounded-2xl bg-[#1c1c1c] p-4">
            <h2 className="font-extrabold">{section.heading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/75">{section.body}</p>
            {section.page ? (
              <button type="button" className="mt-3 text-xs font-bold text-[#f0a020]" onClick={() => openSource({ documentId: artifact.cards[0]?.documentId ?? "", page: section.page! })}>
                Page {section.page}
              </button>
            ) : null}
          </section>
        ))}
      </div>
    </div>
  );
}

function Quiz({ artifact, taskId }: { artifact: Artifact; taskId: string | null }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; explanation: string } | null>(null);
  const [score, setScore] = useState(0);
  const question = artifact.questions[index];

  async function choose(choice: number | "unknown") {
    if (!question || feedback) return;
    const result = await api<{ correct: boolean; explanation: string }>(`/api/v1/artifacts/${artifact.id}/quiz`, {
      method: "POST",
      body: JSON.stringify({ questionId: question.id, choice }),
    });
    setFeedback(result);
    if (result.correct) setScore((value) => value + 1);
    refreshShell();
  }

  if (!question) {
    return (
      <div className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-4 text-center">
        <h1 className="font-serif text-4xl">Quiz done</h1>
        <p className="mt-2 text-white/60">{score} of {artifact.questions.length} correct</p>
        <button
          type="button"
          className="mt-6 h-11 rounded-full bg-white px-5 text-sm font-extrabold text-black"
          onClick={() => {
            if (!taskId) {
              router.push(`/app/courses/${artifact.courseId}`);
              return;
            }
            void api(`/api/v1/dhi/artifacts/${taskId}/plan-session-done`, { method: "POST" }).then(() => {
              refreshShell();
              router.push(`/app/courses/${artifact.courseId}/plan`);
            });
          }}
        >
          {taskId ? "Mark session done" : "Back to course"}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 py-4">
      <Link href={`/app/courses/${artifact.courseId}`} className="text-sm font-bold text-white/50">← {artifact.title}</Link>
      <p className="mt-4 text-xs font-bold text-white/45">{index + 1} of {artifact.questions.length}</p>
      <h1 className="mt-2 text-xl font-extrabold">{question.prompt}</h1>
      <ul className="mt-4 space-y-2">
        {question.choices.map((choice, choiceIndex) => (
          <li key={choice}>
            <button type="button" disabled={Boolean(feedback)} className="w-full rounded-2xl border border-white/10 bg-[#1c1c1c] px-4 py-3 text-left text-sm font-semibold" onClick={() => void choose(choiceIndex)}>
              {choice}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="mt-3 self-start text-sm font-bold text-white/55 underline" disabled={Boolean(feedback)} onClick={() => void choose("unknown")}>I don&apos;t know</button>
      {feedback ? (
        <div className={`mt-auto rounded-3xl p-4 ${feedback.correct ? "bg-[#143024]" : "bg-[#3a1616]"}`}>
          <p className="text-sm font-extrabold">{feedback.correct ? "Correct" : "Not quite"}</p>
          <p className="mt-1 text-sm text-white/80">{feedback.explanation}</p>
          <button
            type="button"
            className="mt-4 h-10 rounded-full bg-white px-4 text-sm font-extrabold text-black"
            onClick={() => {
              setFeedback(null);
              setIndex((value) => value + 1);
            }}
          >
            Continue
          </button>
        </div>
      ) : null}
    </div>
  );
}
