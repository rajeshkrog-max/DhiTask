/**
 * Talk to Dhi (`/app/dhi`): a free conversation, never a quiz.
 * Doubts from any chapter, stress, "where do I begin", planning help.
 * The conversation lives in the browser (sessionStorage) and the last 12
 * messages go to `POST /api/v1/dhi/talk` each time.
 */
"use client";

import { useEffect, useRef, useState } from "react";

import { api } from "@/components/app/api";
import { Icon } from "@/components/app/marks";
import { MessageBody } from "@/components/app/message";
import { DhiSays, YouSaid } from "@/components/app/ui";

type Message = { role: "student" | "dhi"; body: string };

const KEY = "dhirise:talk";
const STARTERS = ["What should I study today?", "Explain my weakest topic simply", "I feel stressed about exams", "How do I remember things better?"];

export function TalkScreen() {
  const [name, setName] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>(STARTERS);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    void api<{ user: { callName: string | null; name: string } }>("/api/v1/me").then((me) => setName(me.user.callName ?? me.user.name)).catch(() => undefined);
    try {
      const saved = window.sessionStorage.getItem(KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Message[];
        if (Array.isArray(parsed)) window.setTimeout(() => setMessages(parsed.slice(-40)), 0);
      }
    } catch {
      /* no storage: start fresh */
    }
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      /* ignore */
    }
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, thinking]);

  async function send(text: string) {
    const body = text.trim();
    if (!body || thinking) return;
    const next = [...messages, { role: "student" as const, body }];
    setMessages(next);
    setDraft("");
    setSuggestions([]);
    setThinking(true);
    try {
      const reply = await api<{ reply: string; suggestions: string[] }>("/api/v1/dhi/talk", { method: "POST", body: JSON.stringify({ messages: next.slice(-12) }) });
      setMessages((current) => [...current, { role: "dhi", body: reply.reply }]);
      setSuggestions(reply.suggestions);
    } catch (reason) {
      setMessages((current) => [...current, { role: "dhi", body: reason instanceof Error ? reason.message : "I couldn't answer just now. Try again in a moment." }]);
    } finally {
      setThinking(false);
      box.current?.focus();
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-72px)] w-full max-w-2xl flex-col px-4 pb-6 pt-2 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-[26px] font-extrabold tracking-tight">Talk to Dhi</h1>
        {messages.length > 0 ? (
          <button type="button" onClick={() => { setMessages([]); setSuggestions(STARTERS); }} className="neu-key h-9 rounded-xl px-3.5 text-xs font-bold text-fg-3">New chat</button>
        ) : null}
      </header>

      <div className="mt-5 flex-1 space-y-4" aria-live="polite">
        <DhiSays>
          <p>Hi{name ? ` ${name}` : ""}! Ask me anything: a doubt from your chapters, how to start, or if you&apos;re just feeling a lot right now. I&apos;m listening.</p>
        </DhiSays>
        {messages.map((message, index) =>
          message.role === "student" ? (
            <YouSaid key={index}>{message.body}</YouSaid>
          ) : (
            <DhiSays key={index}>
              <MessageBody body={message.body} />
            </DhiSays>
          ),
        )}
        {thinking ? <DhiSays typing /> : null}
        <div ref={bottom} />
      </div>

      <div className="sticky bottom-24 mt-6 space-y-3 lg:bottom-6">
        {suggestions.length > 0 && !thinking ? (
          <div className="msg-in flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button key={suggestion} type="button" onClick={() => void send(suggestion)} className="neu-key rounded-xl px-3.5 py-2 text-sm font-bold text-fg-2">{suggestion}</button>
            ))}
          </div>
        ) : null}
        <form
          className="neu flex items-end gap-2 rounded-[26px] p-2 pl-4"
          onSubmit={(event) => {
            event.preventDefault();
            void send(draft);
          }}
        >
          <label htmlFor="talk-box" className="sr-only">Message Dhi</label>
          <textarea
            id="talk-box"
            ref={box}
            rows={1}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              event.target.style.height = "auto";
              event.target.style.height = `${Math.min(160, event.target.scrollHeight)}px`;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send(draft);
              }
            }}
            placeholder="Type to Dhi… (Hinglish is fine)"
            className="max-h-40 min-h-12 flex-1 resize-none bg-transparent py-3 text-[15px] font-medium outline-none placeholder:text-fg-3"
          />
          <button type="submit" aria-label="Send" disabled={!draft.trim() || thinking} className="sun-key grid size-12 shrink-0 place-items-center rounded-2xl disabled:opacity-40">
            <Icon name="send" className="size-5" />
          </button>
        </form>
        <p className="text-center text-[11px] font-semibold text-fg-3">Dhi can make mistakes. For anything heavy, talk to a parent, teacher or counsellor too.</p>
      </div>
    </div>
  );
}
