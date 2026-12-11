/**
 * Small shared pieces for the study flow: Dhi's chat bubble, a typing row,
 * confetti, the milestone celebration and subject chips.
 */
"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

import { DhiMark, Icon } from "@/components/app/marks";

export function DhiSays({ children, typing = false }: { children?: ReactNode; typing?: boolean }) {
  return (
    <div className="msg-in flex items-end gap-3">
      <span className="neu-sm grid size-10 shrink-0 place-items-center rounded-2xl">
        <DhiMark className="size-7" />
      </span>
      <div className="neu-sm max-w-[88%] rounded-[22px] rounded-bl-md px-4 py-3 text-[15px] leading-relaxed text-fg">
        {typing ? (
          <span className="flex gap-1.5 py-1" aria-label="Dhi is typing">
            {[0, 1, 2].map((dot) => (
              <span key={dot} className="typing-dot size-2 rounded-full bg-fg-3" style={{ animationDelay: `${dot * 150}ms` }} />
            ))}
          </span>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

export function YouSaid({ children }: { children: ReactNode }) {
  return (
    <div className="msg-in flex justify-end">
      <p className="max-w-[80%] rounded-[22px] rounded-br-md bg-sun-soft px-4 py-3 text-[15px] font-semibold text-fg shadow-[var(--neu-raise-sm)]">{children}</p>
    </div>
  );
}

/** Shows a typing row for a beat, then the message. */
export function useTyping(key: unknown, ms = 600) {
  const [typing, setTyping] = useState(true);
  useEffect(() => {
    const start = window.setTimeout(() => setTyping(true), 0);
    const stop = window.setTimeout(() => setTyping(false), ms);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(stop);
    };
  }, [key, ms]);
  return typing;
}

const CONFETTI_COLORS = ["#ffbf3c", "#f5a91f", "#4f6bed", "#14a37f", "#e0506b", "#8a4fd8", "#2f8fd6"];

export function Confetti({ pieces = 70 }: { pieces?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: pieces }, (_, index) => ({
        left: (index * 37) % 100,
        color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
        delay: ((index * 53) % 90) / 100,
        fall: 2.2 + ((index * 17) % 15) / 10,
        drift: ((index * 29) % 120) - 60,
        spin: 360 + ((index * 41) % 540),
        round: index % 3 === 0,
      })),
    [pieces],
  );
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[90] overflow-hidden">
      {bits.map((bit, index) => (
        <span
          key={index}
          className="confetti-piece"
          style={
            {
              left: `${bit.left}%`,
              background: bit.color,
              borderRadius: bit.round ? "999px" : "2px",
              "--delay": `${bit.delay}s`,
              "--fall": `${bit.fall}s`,
              "--drift": `${bit.drift}px`,
              "--spin": `${bit.spin}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Full-screen milestone moment: confetti, a big title, one action. */
export function Celebrate({ title, line, action, onAction, onClose }: { title: string; line: string; action: string; onAction: () => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[85] grid place-items-center bg-canvas/80 px-4 backdrop-blur-sm">
      <Confetti />
      <div className="pop-in neu relative w-full max-w-md rounded-[36px] p-8 text-center">
        <span className="float-soft mx-auto grid size-24 place-items-center rounded-[30px] bg-gradient-to-br from-[#ffd56b] to-[#f5a91f] shadow-[0_14px_30px_rgba(214,150,30,0.35)]">
          <Icon name="trophy" className="size-12 text-[#3a2a05]" />
        </span>
        <h2 className="mt-6 text-[28px] font-extrabold tracking-tight">{title}</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-fg-2">{line}</p>
        <button type="button" onClick={onAction} className="sun-key mt-7 flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold">
          {action} <Icon name="arrow" className="size-5" />
        </button>
        <button type="button" onClick={onClose} className="mt-3 text-sm font-bold text-fg-3 hover:text-fg">
          Later
        </button>
      </div>
    </div>
  );
}

export function SubjectChip({ name, color, small = false }: { name: string; color: string; small?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-bold ${small ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"}`} style={{ background: `${color}1f`, color }}>
      <span className="size-1.5 rounded-full" style={{ background: color }} />
      {name}
    </span>
  );
}

export function StepIcon({ step }: { step: "learn" | "cards" | "test" | "exam" }) {
  const name = step === "learn" ? "chat" : step === "cards" ? "cards" : step === "test" ? "quiz" : "trophy";
  return <Icon name={name} className="size-4" />;
}

export const ACTIVITY_LABEL: Record<string, string> = {
  learn: "Learn",
  flashcards: "Flashcards",
  quiz: "Test",
  practice_exam: "Chapter test",
};
