/**
 * Learn with Dhi — three stages.
 *
 * 1. Concept cards ("What you need to know", "This belongs here too").
 * 2. Five-question warm-up with instant green/red feedback.
 * 3. Socratic chat. Orange `[[term]]` buttons open Ask / Explain. Citation
 *    chips open the source viewer on the cited page. Done marks the plan
 *    session complete.
 *
 * Streaming goes through `POST /api/v1/dhi/chat`. Language is English or Hinglish.
 */
"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { announce, api, refreshShell, streamChat } from "@/components/app/api";
import { DhiMark } from "@/components/app/marks";
import { CitationChips, ConceptPopover, RichText, useConceptMenu, type Citation } from "@/components/app/message";
import { useSource } from "@/components/app/source";

type Learn = {
  sessionId: string;
  courseId: string;
  courseTitle: string;
  concept: { id: string; title: string };
  language: "english" | "hinglish";
  stage: "cards" | "warmup" | "chat" | "done";
  document: { id: string; title: string } | null;
  cards: { kicker: string; title: string; body: string; page: number | null }[];
  warmup: { correct: number; answered: number; total: number; next: { id: string; prompt: string; choices: string[]; index: number; total: number; conceptTitle: string } | null };
  messages: { id: string; role: string; body: string; citations: Citation[]; pro: boolean }[];
  proAnswers: { remaining: number; limit: number };
};

type WarmupFeedback = {
  correct: boolean;
  explanation: string;
  page: number | null;
  documentId: string | null;
  documentTitle: string | null;
  finished: boolean;
  warmupCorrect: number;
  warmupTotal: number;
  xpAwarded: number;
  levelUp: { from: number; to: number } | null;
};

export function LearnSession({ courseId, sessionId }: { courseId: string; sessionId: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const openSource = useSource();
  const menu = useConceptMenu();
  const [data, setData] = useState<Learn | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [feedback, setFeedback] = useState<WarmupFeedback | null>(null);
  const [summary, setSummary] = useState<{ correct: number; total: number; xp: number } | null>(null);
  const [lockedQuestion, setLockedQuestion] = useState<Learn["warmup"]["next"]>(null);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState("");
  const [busy, setBusy] = useState(false);
  const sent = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void api<Learn>(`/api/v1/dhi/sessions/${sessionId}`)
      .then((row) => {
        if (!cancelled) setData(row);
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [data?.messages.length, streaming]);

  async function reload() {
    setData(await api<Learn>(`/api/v1/dhi/sessions/${sessionId}`));
  }

  async function send(text: string, warmup: { correct: number; total: number } | null) {
    if (!data) return;
    setBusy(true);
    setStreaming("");
    setData((current) =>
      current
        ? {
            ...current,
            messages: [...current.messages, { id: `local-${Date.now()}`, role: "student", body: text, citations: [], pro: false }],
          }
        : current,
    );
    try {
      await streamChat(
        { sessionId, body: text, language: data.language, warmup },
        (delta) => setStreaming((value) => value + delta),
      );
      setStreaming("");
      await reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Dhi could not answer");
      setStreaming("");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!data || data.stage !== "chat" || summary) return;
    if (data.messages.some((message) => message.role === "student")) return;
    if (sent.current) return;
    sent.current = true;
    const prompt = params.get("q");
    const text = prompt || `In the warm-up I got ${data.warmup.correct} of ${data.warmup.total} right. Walk me through the key ideas from my files and check my understanding as we go.`;
    const warmup = prompt ? null : { correct: data.warmup.correct, total: Math.max(1, data.warmup.total) };
    void send(text, warmup);
    // send closes over the first chat snapshot on purpose
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.stage, data?.sessionId, summary]);

  async function answerWarmup(choice: number | "unknown") {
    if (!data?.warmup.next || feedback) return;
    setLockedQuestion(data.warmup.next);
    const result = await api<WarmupFeedback & { next: Learn["warmup"]["next"] }>(`/api/v1/dhi/sessions/${sessionId}/warmup`, {
      method: "POST",
      body: JSON.stringify({ questionId: data.warmup.next.id, choice }),
    });
    if (result.levelUp) announce(`Level ${result.levelUp.to}`);
    setFeedback(result);
    setData((current) => (current ? { ...current, warmup: { ...current.warmup, correct: result.warmupCorrect, next: result.next } } : current));
  }

  async function continueWarmup() {
    if (!feedback) return;
    if (feedback.finished) {
      setSummary({ correct: feedback.warmupCorrect, total: feedback.warmupTotal, xp: feedback.xpAwarded });
      setFeedback(null);
      refreshShell();
      return;
    }
    setLockedQuestion(null);
    setFeedback(null);
  }

  async function enterChat() {
    await api(`/api/v1/dhi/sessions/${sessionId}/stage`, { method: "POST", body: JSON.stringify({ stage: "chat" }) });
    setSummary(null);
    sent.current = false;
    await reload();
  }

  async function done() {
    const result = await api<{ xpAwarded: number; levelUp: { to: number } | null; courseId: string }>(`/api/v1/dhi/artifacts/${sessionId}/plan-session-done`, { method: "POST" });
    announce(result.levelUp ? `Level ${result.levelUp.to}` : `+${result.xpAwarded} XP`);
    refreshShell();
    router.push(`/app/courses/${courseId}/plan`);
  }

  function ask(term: string, mode: "ask" | "explain") {
    menu.close();
    const text = mode === "explain" ? `Explain ${term} simply and tell me which page it is on` : `Ask about ${term}. How does it connect to ${data?.concept.title ?? "this topic"}?`;
    void send(text, null);
  }

  if (error && !data) return <p className="p-6 text-sm text-red-300">{error}</p>;
  if (!data) return <p className="p-6 text-sm text-white/50">Opening Dhi…</p>;

  const warmupQuestion = feedback ? lockedQuestion : data.warmup.next;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-3xl flex-col px-3 py-3 sm:px-4">
      <header className="flex items-center gap-2">
        <Link href={`/app/courses/${courseId}`} className="grid size-9 place-items-center rounded-full bg-white/10" aria-label="Back to course">←</Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold">{data.concept.title}</p>
          <p className="truncate text-xs text-white/45">{data.courseTitle}</p>
        </div>
        <button
          type="button"
          className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold"
          onClick={() => {
            const language = data.language === "english" ? "hinglish" : "english";
            setData({ ...data, language });
          }}
        >
          {data.language === "english" ? "English" : "Hinglish"}
        </button>
        {data.stage === "chat" ? (
          <button type="button" className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-black" onClick={() => void done()}>
            Done
          </button>
        ) : null}
      </header>

      {data.stage === "cards" ? (
        <section data-testid="concept-card" className="mt-6 flex flex-1 flex-col">
          <p className="text-xs font-bold uppercase tracking-wide text-[#f5c518]">{data.cards[cardIndex]?.kicker}</p>
          <h1 className="mt-2 font-serif text-3xl tracking-tight">{data.cards[cardIndex]?.title}</h1>
          <p className="mt-4 text-base leading-relaxed text-white/80">{data.cards[cardIndex]?.body}</p>
          {data.document && data.cards[cardIndex]?.page ? (
            <button type="button" data-testid="citation-chip" className="mt-4 w-fit rounded-full bg-[#2a2418] px-3 py-1 text-xs font-bold text-[#f0a020]" onClick={() => openSource({ documentId: data.document!.id, page: data.cards[cardIndex]!.page!, title: data.document!.title })}>
              {data.document.title} · p. {data.cards[cardIndex]?.page}
            </button>
          ) : null}
          <button
            type="button"
            className="mt-auto h-12 rounded-full bg-white text-sm font-extrabold text-black"
            onClick={() => {
              if (cardIndex < data.cards.length - 1) setCardIndex((value) => value + 1);
              else void api(`/api/v1/dhi/sessions/${sessionId}/stage`, { method: "POST", body: JSON.stringify({ stage: "warmup" }) }).then(() => reload());
            }}
          >
            {cardIndex < data.cards.length - 1 ? "Continue" : "Start questions"}
          </button>
        </section>
      ) : null}

      {data.stage === "warmup" && summary ? (
        <section className="mt-10 flex flex-1 flex-col">
          <h1 className="font-serif text-4xl tracking-tight">Warmed up</h1>
          <p className="mt-2 text-lg text-white/70">{summary.correct} of {summary.total} correct, +{summary.xp} XP</p>
          <div className="mt-8 flex flex-col gap-2">
            <button type="button" className="h-12 rounded-full bg-white text-sm font-extrabold text-black" onClick={() => void enterChat()}>Continue in the chat</button>
            <Link href={`/app/courses/${courseId}`} className="flex h-12 items-center justify-center rounded-full bg-white/10 text-sm font-bold">+ Flashcards</Link>
            <Link href={`/app/courses/${courseId}`} className="flex h-12 items-center justify-center rounded-full bg-white/10 text-sm font-bold">+ Quiz</Link>
          </div>
        </section>
      ) : null}

      {data.stage === "warmup" && !summary && warmupQuestion ? (
        <section className="mt-6 flex flex-1 flex-col" data-testid="warmup-question">
          <p className="text-xs font-bold text-white/45">{warmupQuestion.index} of {warmupQuestion.total}</p>
          <h1 className="mt-3 text-xl font-extrabold leading-snug">{warmupQuestion.prompt}</h1>
          <ul className="mt-4 space-y-2">
            {warmupQuestion.choices.map((choice, index) => (
              <li key={choice}>
                <button type="button" disabled={Boolean(feedback)} className="flex w-full items-start gap-3 rounded-2xl border border-white/10 bg-[#1c1c1c] px-4 py-3 text-left text-sm font-semibold" onClick={() => void answerWarmup(index)}>
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/10 text-xs">{String.fromCharCode(65 + index)}</span>
                  <span className="min-w-0 break-words">{choice}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="mt-3 self-start text-sm font-bold text-white/55 underline" disabled={Boolean(feedback)} onClick={() => void answerWarmup("unknown")}>I don&apos;t know</button>
          {feedback ? (
            <div className={`mt-auto rounded-3xl p-4 ${feedback.correct ? "bg-[#143024]" : "bg-[#3a1616]"}`}>
              <p className="text-sm font-extrabold">{feedback.correct ? "Correct" : "Not quite"}</p>
              <p className="mt-1 text-sm text-white/80">{feedback.explanation}</p>
              {feedback.documentId && feedback.page ? (
                <button type="button" data-testid="citation-chip" className="mt-3 rounded-full bg-black/30 px-3 py-1 text-xs font-bold text-[#f0a020]" onClick={() => openSource({ documentId: feedback.documentId!, page: feedback.page!, title: feedback.documentTitle ?? undefined })}>
                  {feedback.documentTitle ?? "Notes"} · p. {feedback.page}
                </button>
              ) : null}
              <button type="button" className="mt-4 h-10 rounded-full bg-white px-4 text-sm font-extrabold text-black" onClick={() => void continueWarmup()}>Continue</button>
            </div>
          ) : null}
        </section>
      ) : null}

      {data.stage === "chat" ? (
        <section className="mt-3 flex min-h-0 flex-1 flex-col">
          <p className="text-right text-[11px] font-bold text-white/40">{data.proAnswers.remaining} of {data.proAnswers.limit} Pro answers left today</p>
          <div ref={scroller} className="mt-2 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-3">
            {data.messages.map((message) => (
              <article key={message.id} data-testid={message.role === "dhi" ? "dhi-message" : undefined} className={message.role === "student" ? "ml-auto max-w-[90%] rounded-2xl bg-white/10 px-3 py-2" : "max-w-[95%]"}>
                {message.role === "dhi" ? (
                  <div className="flex gap-2">
                    <DhiMark className="size-7 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold text-[#f5c518]">PRO · Smart answer</p>
                      <RichText body={message.body} onTerm={(term, anchor) => menu.open(term, anchor)} />
                      <CitationChips citations={message.citations} onOpen={(citation) => openSource({ documentId: citation.documentId, page: citation.page, title: citation.label })} />
                    </div>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
                )}
              </article>
            ))}
            {streaming ? (
              <article data-testid="dhi-message" className="max-w-[95%]">
                <RichText body={streaming} onTerm={(term, anchor) => menu.open(term, anchor)} />
              </article>
            ) : null}
          </div>
          <form
            className="sticky bottom-0 flex items-center gap-2 rounded-full border border-white/10 bg-[#1c1c1c] p-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              const text = draft.trim();
              if (!text || busy) return;
              setDraft("");
              void send(text, null);
            }}
          >
            <input className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-none" value={draft} placeholder="Ask Dhi about your course…" onChange={(event) => setDraft(event.target.value)} />
            <button type="submit" className="grid size-10 place-items-center rounded-full bg-white text-black" aria-label="Send" disabled={busy}>↑</button>
          </form>
          <p className="mt-1 text-center text-[11px] text-white/35">Dhi can make mistakes.</p>
        </section>
      ) : null}

      {error ? <p className="mt-2 text-sm text-red-300">{error}</p> : null}
      {menu.menu ? (
        <ConceptPopover term={menu.menu.term} anchor={menu.menu.anchor} onAsk={(term) => ask(term, "ask")} onExplain={(term) => ask(term, "explain")} onClose={menu.close} />
      ) : null}
    </div>
  );
}
