/**
 * On-page flip card. Three sample cards, keyboard and pointer friendly.
 * The 3D turn is CSS; reduced motion drops the transition globally.
 */
"use client";

import { useState } from "react";

import { flashcards } from "@/lib/landing-content";
import { cn } from "@/lib/utils";

export function FlashcardPreview() {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = flashcards[index];

  function go(next: number) {
    setIndex(next);
    setFlipped(false);
  }

  return (
    <div className="rounded-[24px] bg-cream p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-extrabold text-ink">Respiration deck</p>
        <p className="text-xs font-extrabold tabular-nums text-muted">
          {index + 1} of {flashcards.length}
        </p>
      </div>

      <div className="mt-4 [perspective:1200px]">
        <button
          type="button"
          aria-pressed={flipped}
          aria-label={flipped ? `Answer: ${card.answer}` : `Question: ${card.question}. Show the answer.`}
          onClick={() => setFlipped((value) => !value)}
          className={cn(
            "relative block h-[220px] w-full text-left transition-transform duration-500 [transform-style:preserve-3d]",
            flipped && "[transform:rotateY(180deg)]",
          )}
        >
          <span className="absolute inset-0 flex flex-col rounded-[20px] border border-line bg-white p-5 [backface-visibility:hidden]">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-forest">Question</span>
            <span className="mt-3 font-serif text-[1.45rem] leading-tight tracking-[-0.03em] text-ink">
              {card.question}
            </span>
            <span className="mt-auto text-sm font-bold text-muted">Tap to flip</span>
          </span>
          <span className="absolute inset-0 flex flex-col rounded-[20px] bg-forest p-5 text-cream [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-marigold">Answer</span>
            <span className="mt-3 font-serif text-[1.35rem] leading-tight tracking-[-0.03em]">{card.answer}</span>
            <span className="mt-auto text-sm font-extrabold text-marigold">{card.citation}</span>
          </span>
        </button>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          type="button"
          className="h-11 rounded-full border border-line bg-white px-4 text-sm font-extrabold text-ink disabled:opacity-40"
          disabled={index === 0}
          onClick={() => go(index - 1)}
        >
          Previous
        </button>
        <div className="flex gap-1.5" aria-hidden>
          {flashcards.map((item, dot) => (
            <span
              key={item.id}
              className={cn("size-2 rounded-full", dot === index ? "bg-forest" : "bg-ink/15")}
            />
          ))}
        </div>
        <button
          type="button"
          className="h-11 rounded-full bg-ink px-4 text-sm font-extrabold text-cream disabled:opacity-40"
          disabled={index === flashcards.length - 1}
          onClick={() => go(index + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
