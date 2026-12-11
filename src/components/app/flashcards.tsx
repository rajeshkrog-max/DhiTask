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
import { DhiMark, Icon } from "@/components/app/marks";
import { useSource } from "@/components/app/source";
import { ReportQuestion } from "@/components/app/report";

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

  if (error) return <p className="p-6 text-sm text-danger">{error}</p>;
  if (!artifact) return <p className="p-6 text-sm text-fg-3">Opening material…</p>;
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
    <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-4 py-6">
      <header className="flex items-center gap-3">
        <Link href={`/app/courses/${artifact.courseId}`} className="grid size-11 place-items-center rounded-2xl border border-hairline bg-surface text-fg-2 hover:bg-chip" aria-label="Close deck"><Icon name="close" /></Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-black">{artifact.title}</p>
          <p className="text-sm font-bold text-fg-3">{phase === "finished" ? "Done" : `${Math.min(cursor + 1, order.length)} of ${order.length}`}</p>
        </div>
      </header>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-hairline">
        <div className="h-full rounded-full bg-mint transition-all duration-500" style={{ width: `${order.length === 0 ? 0 : (cursor / order.length) * 100}%` }} />
      </div>
      {banner ? <p className="mt-4 rounded-2xl bg-sun-soft px-3 py-2 text-sm font-semibold text-amber-ink">{banner}</p> : null}
      {phase === "finished" || !card ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <DhiMark className="msg-in size-16" />
          <h1 className="mt-4 text-[32px] font-black tracking-tight">Deck complete!</h1>
          <p className="mt-2 text-fg-3">{artifact.conceptTitle}</p>
          <button type="button" className="press mt-6 h-12 rounded-2xl bg-fg px-6 text-sm font-black text-white" onClick={() => void finishPlan()}>
            {taskId ? "Mark session done" : "Back to course"}
          </button>
        </div>
      ) : (
        <>
          <button
            type="button"
            data-testid="flashcard"
            key={`${card.id}-${flipped}`}
            className="msg-in mt-6 flex min-h-[320px] max-h-[480px] flex-1 flex-col items-center justify-center rounded-[32px] border border-hairline bg-surface px-8 py-10 text-center shadow-[0_20px_50px_rgba(30,31,51,0.07)] transition-transform hover:-translate-y-0.5"
            onClick={() => setFlipped((value) => !value)}
          >
            <span className={`mb-5 rounded-full px-3 py-1 text-xs font-black uppercase tracking-wide ${flipped ? "bg-mint-soft text-mint-ink" : "bg-sun-soft text-amber-ink"}`}>{flipped ? "Answer" : "Question"}</span>
            <p className="max-w-xl text-[21px] font-bold leading-relaxed sm:text-[23px]">{flipped ? card.back : card.front}</p>
            {flipped ? (
              <div data-testid="card-back" className="mt-6">
                <p className="text-xs font-black uppercase tracking-wide text-fg-3">Concept</p>
                <p className="mt-1 text-sm font-black">{card.testedConcept}</p>
                {card.documentId && card.sourcePage ? (
                  <span
                    role="link"
                    data-testid="citation-chip"
                    className="mt-3 inline-flex rounded-full bg-chip px-3.5 py-2 text-[13px] font-black text-fg"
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
              <p className="mt-8 text-sm font-bold text-fg-3">Tap to see the answer</p>
            )}
          </button>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button type="button" data-testid="wrong-button" className="press h-14 rounded-2xl border-2 border-hairline bg-surface text-[15px] font-black text-clay-ink hover:border-clay" onClick={() => void grade(false)}>
              Still learning
            </button>
            <button type="button" data-testid="right-button" className="press h-14 rounded-2xl bg-mint text-[15px] font-black text-white shadow-[0_4px_0_var(--color-mint-ink)]" onClick={() => void grade(true)}>
              Got it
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
    <div className="mx-auto w-full max-w-2xl px-4 py-8">
      <Link href={`/app/courses/${artifact.courseId}`} className="inline-flex items-center gap-1.5 text-sm font-black text-fg-3 hover:text-fg"><Icon name="back" className="size-4" /> Course</Link>
      <h1 className="mt-3 text-[30px] font-black tracking-tight">{artifact.title}</h1>
      <div className="mt-5 space-y-4">
        {(artifact.guide ?? []).map((section) => (
          <section key={section.heading} className="rounded-3xl border border-hairline bg-surface p-6">
            <h2 className="text-lg font-black">{section.heading}</h2>
            <p className="mt-2 text-base leading-relaxed text-fg-2">{section.body}</p>
            {section.page ? (
              <button type="button" className="mt-3 rounded-full bg-chip px-3.5 py-2 text-[13px] font-black" onClick={() => openSource({ documentId: artifact.cards[0]?.documentId ?? "", page: section.page! })}>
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
  const [feedback, setFeedback] = useState<{ correct: boolean; explanation: string; mixUp?: string | null } | null>(null);
  const [score, setScore] = useState(0);
  const question = artifact.questions[index];

  async function choose(choice: number | "unknown") {
    if (!question || feedback) return;
    const result = await api<{ correct: boolean; explanation: string; mixUp?: string | null }>(`/api/v1/artifacts/${artifact.id}/quiz`, {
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
        <DhiMark className="msg-in size-16" />
        <h1 className="mt-4 text-[32px] font-black tracking-tight">Quiz done!</h1>
        <p className="mt-2 text-lg font-bold text-fg-2">{score} of {artifact.questions.length} correct</p>
        <button
          type="button"
          className="press mt-6 h-12 rounded-2xl bg-fg px-6 text-sm font-black text-white"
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
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 py-6">
      <div className="flex items-center gap-3">
        <Link href={`/app/courses/${artifact.courseId}`} className="grid size-11 place-items-center rounded-2xl border border-hairline bg-surface text-fg-2 hover:bg-chip" aria-label="Close quiz"><Icon name="close" /></Link>
        <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-hairline"><div className="h-full rounded-full bg-mint transition-all duration-500" style={{ width: `${(index / artifact.questions.length) * 100}%` }} /></div>
        <span className="text-sm font-black text-fg-3">{index + 1}/{artifact.questions.length}</span>
      </div>
      <p className="mt-8 text-sm font-black text-fg-3">{artifact.title}</p>
      <h1 key={question.id} className="msg-in mt-2 text-[24px] font-black leading-snug">{question.prompt}</h1>
      <ul className="mt-6 space-y-3">
        {question.choices.map((choice, choiceIndex) => (
          <li key={choice}>
            <button type="button" disabled={Boolean(feedback)} className="group flex w-full items-start gap-4 rounded-2xl border-2 border-hairline bg-surface px-5 py-4 text-left text-base font-bold transition-all hover:-translate-y-0.5 hover:border-indigo disabled:hover:translate-y-0 disabled:hover:border-hairline" onClick={() => void choose(choiceIndex)}>
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-chip text-sm font-black text-fg-2 group-hover:bg-indigo-soft group-hover:text-indigo">{String.fromCharCode(65 + choiceIndex)}</span>
              <span className="min-w-0 break-words pt-0.5">{choice}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex min-h-8 items-center justify-between gap-3">
        <button type="button" className="text-sm font-black text-fg-3 underline-offset-4 hover:text-fg hover:underline disabled:opacity-40" disabled={Boolean(feedback)} onClick={() => void choose("unknown")}>I don&apos;t know yet</button>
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
          <button
            type="button"
            className="press mt-4 h-12 rounded-2xl bg-fg px-6 text-sm font-black text-white"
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
