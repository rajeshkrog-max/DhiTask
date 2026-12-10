/**
 * Socratic chat mock with an English / Hinglish switch.
 * Messages are static copy from `landing-content`. Citations stay on the
 * same pages in both languages.
 */
"use client";

import { useState } from "react";

import { LogoMark } from "@/components/landing/logo";
import { chatThreads } from "@/lib/landing-content";
import { cn } from "@/lib/utils";
import type { LanguageMode } from "@/types/landing";

export function DhiChatPreview() {
  const [language, setLanguage] = useState<LanguageMode>("english");
  const messages = chatThreads[language];

  return (
    <div className="rounded-[24px] bg-cream p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <LogoMark className="size-10" />
        <div className="min-w-0">
          <p className="font-serif text-xl leading-none tracking-[-0.03em] text-ink">Dhi</p>
          <p className="mt-1 text-xs font-bold text-muted">Asks first. Cites the page.</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-1 rounded-full bg-white p-1" role="group" aria-label="Lesson language">
        {(
          [
            ["english", "English"],
            ["hinglish", "Hinglish"],
          ] as const
        ).map(([id, label]) => {
          const selected = language === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              className={cn(
                "h-10 rounded-full text-sm font-extrabold transition-colors",
                selected ? "bg-ink text-cream" : "text-ink hover:bg-cream",
              )}
              onClick={() => setLanguage(id)}
            >
              {label}
            </button>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">
        {language === "english" ? "Dhi is speaking English" : "Dhi is speaking Hinglish"}
      </p>

      <div className="mt-4 space-y-3">
        {messages.map((message) => {
          const mine = message.from === "student";
          return (
            <div key={message.id} className={cn("max-w-[95%]", mine && "ml-auto max-w-[88%]")}>
              <p
                className={cn(
                  "rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words",
                  mine ? "rounded-br-md bg-ink text-cream" : "rounded-bl-md bg-white text-ink",
                )}
              >
                {message.text}
              </p>
              {message.citation ? (
                <p className="mt-1.5 px-1 text-xs font-extrabold text-forest">{message.citation}</p>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
