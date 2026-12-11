/**
 * Dhi message rendering.
 *
 * Responsibility: turn `[[term]]` markers into orange underlined buttons and
 * render PDF citations as chips. Clicking a term opens the Ask / Explain
 * popover. Clicking a citation is handled by the caller (the source viewer).
 *
 * Input: message body, citation list, click handlers.
 * Output: React nodes. No network calls.
 */
"use client";

import { useEffect, useState } from "react";

import { formatChem } from "@/lib/chem";

export type Citation = {
  documentId: string;
  page: number;
  quote?: string;
  label?: string;
};

export function RichText({ body, onTerm }: { body: string; onTerm: (term: string, anchor: HTMLElement) => void }) {
  const parts = formatChem(body).split(/(\[\[[^\]]+\]\])/g);
  return (
    <p className="whitespace-pre-wrap break-words text-[16px] leading-[1.75] text-fg">
      {parts.map((part, index) => {
        const match = /^\[\[(.+)\]\]$/.exec(part);
        if (!match) return <span key={index}>{part}</span>;
        const term = match[1] ?? part;
        return (
          // A span, not a button, so long terms wrap with the sentence. Still a keyboard-reachable control.
          <span
            key={index}
            role="button"
            tabIndex={0}
            data-testid="concept-term"
            className="cursor-pointer rounded-sm font-black text-fg underline decoration-[#ff9a3d] decoration-[3px] underline-offset-[5px] [box-decoration-break:clone] transition-colors hover:bg-sun-soft"
            onClick={(event) => onTerm(term, event.currentTarget)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onTerm(term, event.currentTarget);
              }
            }}
          >
            {term}
          </span>
        );
      })}
    </p>
  );
}

/** Plain Dhi text (Talk to Dhi): **bold**, subscripts, line breaks; no term buttons. */
export function MessageBody({ body }: { body: string }) {
  const parts = formatChem(body.replace(/\[\[([^\]]+)\]\]/g, "$1")).split(/(\*\*[^*]+\*\*)/g);
  return (
    <p className="whitespace-pre-wrap break-words">
      {parts.map((part, index) => (/^\*\*[^*]+\*\*$/.test(part) ? <b key={index}>{part.slice(2, -2)}</b> : <span key={index}>{part}</span>))}
    </p>
  );
}

export function CitationChips({ citations, onOpen }: { citations: Citation[]; onOpen: (citation: Citation) => void }) {
  if (citations.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {citations.map((citation, index) => (
        <button
          key={`${citation.documentId}-${citation.page}-${index}`}
          type="button"
          data-testid="citation-chip"
          className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-chip px-3 py-1.5 text-left text-[13px] font-black text-fg transition-colors hover:bg-sun-soft"
          onClick={() => onOpen(citation)}
        >
          <svg viewBox="0 0 24 24" className="size-3.5 shrink-0 text-fg-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M7 3h7l5 5v13H7zM14 3v5h5" /></svg>
          <span className="truncate">{citation.label ?? `p. ${citation.page}`}</span>
        </button>
      ))}
    </div>
  );
}

export function ConceptPopover({
  term,
  anchor,
  onAsk,
  onExplain,
  onClose,
}: {
  term: string;
  anchor: HTMLElement;
  onAsk: (term: string) => void;
  onExplain: (term: string) => void;
  onClose: () => void;
}) {
  const rect = anchor.getBoundingClientRect();
  const left = Math.min(rect.left, window.innerWidth - 220);
  const top = Math.min(rect.bottom + 8, window.innerHeight - 120);

  useEffect(() => {
    const close = () => onClose();
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [onClose]);

  return (
    <>
      <button type="button" aria-label="Close concept menu" className="fixed inset-0 z-40 cursor-default" onClick={onClose} />
      <div
        data-testid="concept-popover"
        role="menu"
        className="msg-in fixed z-50 w-56 overflow-hidden rounded-2xl border border-hairline bg-surface p-1.5 shadow-[0_16px_40px_rgba(30,31,51,0.16)]"
        style={{ left, top }}
      >
        <p className="truncate px-3 pb-1.5 pt-1 text-[12px] font-black uppercase tracking-wide text-fg-3">{term}</p>
        <button type="button" role="menuitem" className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-extrabold hover:bg-chip" onClick={() => onAsk(term)}>
          How does it connect?
        </button>
        <button type="button" role="menuitem" className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-extrabold hover:bg-chip" onClick={() => onExplain(term)}>
          Explain it simply
        </button>
      </div>
    </>
  );
}

export function useConceptMenu() {
  const [menu, setMenu] = useState<{ term: string; anchor: HTMLElement } | null>(null);
  return {
    menu,
    open: (term: string, anchor: HTMLElement) => setMenu({ term, anchor }),
    close: () => setMenu(null),
  };
}
