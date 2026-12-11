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
import { DhiMark, Icon } from "@/components/app/marks";
import { CitationChips, ConceptPopover, RichText, useConceptMenu, type Citation } from "@/components/app/message";
import { useSource } from "@/components/app/source";
import { ReportQuestion } from "@/components/app/report";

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
  mixUp?: string | null;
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
  const composer = useRef<HTMLTextAreaElement>(null);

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
    const box = scroller.current;
    if (!box) return;
    // Glide to the newest message; jump instantly while text is streaming so it never lags.
    box.scrollTo({ top: box.scrollHeight, behavior: streaming ? "auto" : "smooth" });
  }, [data?.messages.length, streaming, busy]);

  useEffect(() => {
    const field = composer.current;
    if (!field) return;
    field.style.height = "0px";
    field.style.height = `${Math.min(field.scrollHeight, 160)}px`;
  }, [draft]);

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

  if (error && !data) return <p className="p-6 text-sm text-danger">{error}</p>;
  if (!data) {
    return (
      <div className="grid min-h-[100dvh] place-items-center bg-canvas" aria-busy="true">
        <div className="flex flex-col items-center gap-3">
          <DhiMark className="size-14 animate-bounce" />
          <p className="text-sm font-extrabold text-fg-3">Opening Dhi…</p>
        </div>
      </div>
    );
  }

  const warmupQuestion = feedback ? lockedQuestion : data.warmup.next;
  const steps = [
    { id: "cards", label: "Read" },
    { id: "warmup", label: "Warm-up" },
    { id: "chat", label: "Learn" },
  ];
  const stepIndex = Math.max(0, steps.findIndex((step) => step.id === data.stage));
  const lastDhi = [...data.messages].reverse().find((message) => message.role === "dhi");
  const quickReplies = [
    "Explain it simpler",
    "Give me a real-life example",
    "Quiz me on this",
    data.language === "hinglish" ? "Explain in English" : "Hinglish mein samjhao",
  ];
  const card = data.cards[cardIndex];

  function submitDraft() {
    const text = draft.trim();
    if (!text || busy) return;
    setDraft("");
    void send(text, null);
  }

  function quick(text: string) {
    if (busy || !data) return;
    if (text === "Hinglish mein samjhao" || text === "Explain in English") {
      const language = text === "Explain in English" ? "english" : "hinglish";
      setData({ ...data, language });
    }
    void send(text, null);
  }

  return (
    <div className="flex h-[100dvh] flex-col bg-canvas">
      <header className="z-20 flex shrink-0 items-center gap-3 border-b border-hairline bg-surface/90 px-3 py-3 backdrop-blur-md sm:px-6">
        <Link href={`/app/courses/${courseId}`} className="grid size-11 shrink-0 place-items-center rounded-2xl border border-hairline text-fg transition-colors hover:bg-chip" aria-label="Back to course">
          <Icon name="back" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-bold text-fg-3">{data.courseTitle}</p>
          <h1 className="truncate text-[17px] font-black leading-tight">{data.concept.title}</h1>
        </div>
        <ol className="hidden items-center gap-1.5 md:flex" aria-label="Session steps">
          {steps.map((step, index) => {
            const done = index < stepIndex || data.stage === "done";
            const current = index === stepIndex && data.stage !== "done";
            return (
              <li
                key={step.id}
                aria-current={current ? "step" : undefined}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-black transition-colors ${done ? "bg-mint-soft text-mint-ink" : current ? "bg-sun text-fg" : "bg-chip text-fg-3"}`}
              >
                {done ? <Icon name="tick" className="size-3.5" /> : null}
                {step.label}
              </li>
            );
          })}
        </ol>
        <div role="group" aria-label="Language" className="hidden rounded-xl bg-chip p-1 sm:flex">
          {(["english", "hinglish"] as const).map((language) => (
            <button
              key={language}
              type="button"
              aria-pressed={data.language === language}
              className={`rounded-lg px-3 py-1.5 text-[13px] font-black capitalize transition-all ${data.language === language ? "bg-surface text-fg shadow-sm" : "text-fg-3 hover:text-fg"}`}
              onClick={() => setData({ ...data, language })}
            >
              {language}
            </button>
          ))}
        </div>
        {data.stage === "chat" ? (
          <button type="button" className="press h-11 shrink-0 rounded-2xl bg-fg px-4 text-sm font-black text-white transition-colors hover:bg-mint" onClick={() => void done()}>
            Finish
          </button>
        ) : null}
      </header>

      {data.stage === "cards" && card ? (
        <main className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-8">
          <section key={cardIndex} data-testid="concept-card" className="msg-in w-full max-w-2xl rounded-[32px] border border-hairline bg-surface p-7 shadow-[0_20px_50px_rgba(30,31,51,0.07)] sm:p-10">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-sun-soft px-3 py-1.5 text-xs font-black uppercase tracking-wide text-amber-ink">{card.kicker}</span>
              <span className="flex gap-1.5" aria-label={`Card ${cardIndex + 1} of ${data.cards.length}`}>
                {data.cards.map((_, index) => (
                  <span key={index} className={`h-2 rounded-full transition-all duration-300 ${index === cardIndex ? "w-6 bg-fg" : index < cardIndex ? "w-2 bg-fg-3" : "w-2 bg-hairline-strong"}`} />
                ))}
              </span>
            </div>
            <h2 className="mt-5 text-[28px] font-black leading-tight tracking-tight sm:text-[32px]">{card.title}</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-fg-2">{card.body}</p>
            {data.document && card.page ? (
              <button type="button" data-testid="citation-chip" className="mt-5 inline-flex items-center gap-2 rounded-full bg-chip px-3.5 py-2 text-[13px] font-black text-fg transition-colors hover:bg-sun-soft" onClick={() => openSource({ documentId: data.document!.id, page: card.page!, title: data.document!.title })}>
                <Icon name="page" className="size-4 text-fg-3" /> {data.document.title} · p. {card.page}
              </button>
            ) : null}
            <button
              type="button"
              className="press mt-8 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-fg text-base font-black text-white shadow-[0_4px_0_#000] transition-transform hover:-translate-y-0.5"
              onClick={() => {
                if (cardIndex < data.cards.length - 1) setCardIndex((value) => value + 1);
                else void api(`/api/v1/dhi/sessions/${sessionId}/stage`, { method: "POST", body: JSON.stringify({ stage: "warmup" }) }).then(() => reload());
              }}
            >
              {cardIndex < data.cards.length - 1 ? "Continue" : "Start warm-up"} <Icon name="arrow" className="size-5" />
            </button>
          </section>
        </main>
      ) : null}

      {data.stage === "warmup" && summary ? (
        <main className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-8">
          <section className="msg-in w-full max-w-md rounded-[32px] border border-hairline bg-surface p-8 text-center shadow-[0_20px_50px_rgba(30,31,51,0.07)]">
            <DhiMark className="mx-auto size-16" />
            <h2 className="mt-4 text-[28px] font-black">Warmed up!</h2>
            <p className="mt-1 text-lg font-bold text-fg-2">{summary.correct} of {summary.total} correct</p>
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sun-soft px-3.5 py-1.5 text-sm font-black text-amber-ink">+{summary.xp} XP</span>
            <button type="button" className="press mt-7 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-sun text-base font-black text-fg shadow-[0_4px_0_var(--color-sun-deep)]" onClick={() => void enterChat()}>
              Learn it with Dhi <Icon name="arrow" className="size-5" />
            </button>
            <Link href={`/app/courses/${courseId}`} className="mt-3 block text-sm font-black text-fg-3 hover:text-fg">Back to course</Link>
          </section>
        </main>
      ) : null}

      {data.stage === "warmup" && !summary && warmupQuestion ? (
        <main className="flex flex-1 justify-center overflow-y-auto px-4 py-8">
          <section key={warmupQuestion.id} className="msg-in flex w-full max-w-2xl flex-col" data-testid="warmup-question">
            <div className="flex items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-hairline">
                <div className="h-full rounded-full bg-mint transition-all duration-500" style={{ width: `${((warmupQuestion.index - (feedback ? 0 : 1)) / warmupQuestion.total) * 100}%` }} />
              </div>
              <span className="text-sm font-black text-fg-3">{warmupQuestion.index}/{warmupQuestion.total}</span>
            </div>
            <h2 className="mt-8 text-[24px] font-black leading-snug sm:text-[26px]">{warmupQuestion.prompt}</h2>
            <ul className="mt-6 space-y-3">
              {warmupQuestion.choices.map((choice, index) => (
                <li key={choice}>
                  <button
                    type="button"
                    disabled={Boolean(feedback)}
                    className="group flex w-full items-start gap-4 rounded-2xl border-2 border-hairline bg-surface px-5 py-4 text-left text-base font-bold transition-all hover:-translate-y-0.5 hover:border-indigo disabled:hover:translate-y-0 disabled:hover:border-hairline"
                    onClick={() => void answerWarmup(index)}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-chip text-sm font-black text-fg-2 group-hover:bg-indigo-soft group-hover:text-indigo">{String.fromCharCode(65 + index)}</span>
                    <span className="min-w-0 break-words pt-0.5">{choice}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex min-h-8 items-center justify-between gap-3">
              {!feedback ? (
                <button type="button" className="text-sm font-black text-fg-3 underline-offset-4 hover:text-fg hover:underline" onClick={() => void answerWarmup("unknown")}>I don&apos;t know yet</button>
              ) : <span />}
              <ReportQuestion key={warmupQuestion.id} questionId={warmupQuestion.id} />
            </div>
            {!feedback ? null : (
              <div className={`msg-in mt-6 rounded-3xl p-5 ${feedback.correct ? "bg-mint-soft" : "bg-clay-soft"}`}>
                <p className={`flex items-center gap-2 text-lg font-black ${feedback.correct ? "text-mint-ink" : "text-clay-ink"}`}>
                  {feedback.correct ? <Icon name="tick" className="size-5" /> : null}
                  {feedback.correct ? "Correct!" : "Not quite. Here's the idea:"}
                </p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-fg-2">{feedback.explanation}</p>
          {feedback.mixUp ? (
            <p className="mt-3 rounded-2xl bg-surface px-4 py-3 text-sm leading-relaxed text-fg-2">
              <span className="font-black text-clay-ink">Common mix-up: </span>
              {feedback.mixUp}
            </p>
          ) : null}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button type="button" className="press h-12 rounded-2xl bg-fg px-6 text-sm font-black text-white" onClick={() => void continueWarmup()}>Continue</button>
                  {feedback.documentId && feedback.page ? (
                    <button type="button" data-testid="citation-chip" className="inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-2 text-[13px] font-black" onClick={() => openSource({ documentId: feedback.documentId!, page: feedback.page!, title: feedback.documentTitle ?? undefined })}>
                      <Icon name="page" className="size-4 text-fg-3" /> {feedback.documentTitle ?? "Notes"} · p. {feedback.page}
                    </button>
                  ) : null}
                </div>
              </div>
            )}
          </section>
        </main>
      ) : null}

      {data.stage === "chat" ? (
        <>
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6 sm:px-6">
              {data.messages.map((message) =>
                message.role === "student" ? (
                  <article key={message.id} className="msg-in ml-auto max-w-[85%] rounded-[22px] rounded-br-md bg-indigo px-4.5 py-3 text-white shadow-[0_6px_16px_rgba(75,79,216,0.22)]">
                    <p className="whitespace-pre-wrap break-words text-[15px] font-semibold leading-relaxed">{message.body}</p>
                  </article>
                ) : (
                  <article key={message.id} data-testid="dhi-message" className="msg-in flex max-w-full gap-3">
                    <DhiMark className="mt-1 hidden size-9 shrink-0 sm:block" />
                    <div className="min-w-0 flex-1 rounded-[22px] rounded-tl-md border border-hairline bg-surface px-4 py-4 shadow-[0_4px_14px_rgba(30,31,51,0.04)] sm:px-5">
                      {message.pro ? <p className="mb-1.5 inline-flex rounded-full bg-indigo-soft px-2.5 py-0.5 text-[11px] font-black tracking-wide text-indigo">SMART ANSWER</p> : null}
                      <RichText body={message.body} onTerm={(term, anchor) => menu.open(term, anchor)} />
                      <CitationChips citations={message.citations} onOpen={(citation) => openSource({ documentId: citation.documentId, page: citation.page, title: citation.label })} />
                    </div>
                  </article>
                ),
              )}
              {busy && !streaming ? (
                <div className="msg-in flex items-center gap-3" role="status" aria-label="Dhi is typing">
                  <DhiMark className="size-9 shrink-0" />
                  <div className="flex gap-1.5 rounded-[22px] rounded-tl-md border border-hairline bg-surface px-5 py-4">
                    {[0, 1, 2].map((dot) => (
                      <span key={dot} className="typing-dot size-2 rounded-full bg-fg-3" style={{ animationDelay: `${dot * 0.15}s` }} />
                    ))}
                  </div>
                </div>
              ) : null}
              {streaming ? (
                <article data-testid="dhi-message" className="flex max-w-full gap-3">
                  <DhiMark className="mt-1 hidden size-9 shrink-0 sm:block" />
                  <div className="live-caret min-w-0 flex-1 rounded-[22px] rounded-tl-md border border-hairline bg-surface px-5 py-4">
                    <RichText body={streaming} onTerm={(term, anchor) => menu.open(term, anchor)} />
                  </div>
                </article>
              ) : null}
              {!busy && lastDhi ? (
                <div className="msg-in -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pl-12" aria-label="Quick replies">
                  {quickReplies.map((text) => (
                    <button key={text} type="button" className="press shrink-0 rounded-full border border-hairline bg-surface px-4 py-2 text-sm font-extrabold text-fg-2 transition-colors hover:border-sun hover:bg-sun-soft hover:text-fg" onClick={() => quick(text)}>
                      {text}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          <div className="shrink-0 bg-gradient-to-t from-canvas via-canvas to-canvas/0 px-4 pb-4 pt-2 sm:px-6">
            <form
              className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-[26px] border border-hairline bg-surface p-2 pl-5 shadow-[0_10px_30px_rgba(30,31,51,0.08)] transition-shadow focus-within:border-indigo/40 focus-within:shadow-[0_10px_30px_rgba(75,79,216,0.14)]"
              onSubmit={(event) => {
                event.preventDefault();
                submitDraft();
              }}
            >
              <label htmlFor="dhi-composer" className="sr-only">Message Dhi</label>
              <textarea
                id="dhi-composer"
                ref={composer}
                rows={1}
                className="max-h-40 min-w-0 flex-1 resize-none bg-transparent py-3 text-[15px] font-semibold leading-relaxed outline-none placeholder:text-fg-3"
                value={draft}
                placeholder={data.language === "hinglish" ? "Apna doubt likho…" : "Ask Dhi anything about this topic…"}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    submitDraft();
                  }
                }}
              />
              <button type="submit" className="press grid size-12 shrink-0 place-items-center rounded-2xl bg-sun text-fg transition-all disabled:bg-chip disabled:text-fg-3" aria-label="Send" disabled={busy || !draft.trim()}>
                <Icon name="send" />
              </button>
            </form>
            <p className="mt-2 text-center text-xs font-bold text-fg-3">
              Dhi teaches from your pages and can make mistakes · {data.proAnswers.remaining} of {data.proAnswers.limit} smart answers left today
            </p>
          </div>
        </>
      ) : null}

      {error ? <p className="px-4 pb-2 text-center text-sm font-bold text-danger">{error}</p> : null}
      {menu.menu ? (
        <ConceptPopover term={menu.menu.term} anchor={menu.menu.anchor} onAsk={(term) => ask(term, "ask")} onExplain={(term) => ask(term, "explain")} onClose={menu.close} />
      ) : null}
    </div>
  );
}
