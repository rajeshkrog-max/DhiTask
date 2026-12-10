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

export type Citation = {
  documentId: string;
  page: number;
  quote?: string;
  label?: string;
};

export function RichText({ body, onTerm }: { body: string; onTerm: (term: string, anchor: HTMLButtonElement) => void }) {
  const parts = body.split(/(\[\[[^\]]+\]\])/g);
  return (
    <p className="whitespace-pre-wrap break-words text-[15px] leading-7">
      {parts.map((part, index) => {
        const match = /^\[\[(.+)\]\]$/.exec(part);
        if (!match) return <span key={index}>{part}</span>;
        const term = match[1] ?? part;
        return (
          <button
            key={index}
            type="button"
            data-testid="concept-term"
            className="font-semibold text-[#f0a020] underline decoration-[#f0a020]/80 underline-offset-[3px]"
            onClick={(event) => onTerm(term, event.currentTarget)}
          >
            {term}
          </button>
        );
      })}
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
          className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#2a2418] px-2.5 py-1 text-left text-xs font-bold text-[#f0a020]"
          onClick={() => onOpen(citation)}
        >
          <span aria-hidden>▤</span>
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
        className="fixed z-50 w-52 overflow-hidden rounded-2xl border border-white/10 bg-[#2a2a2a] py-1.5 shadow-2xl"
        style={{ left, top }}
      >
        <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wide text-white/40">{term}</p>
        <button type="button" role="menuitem" className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold hover:bg-white/5" onClick={() => onAsk(term)}>
          <span aria-hidden>↳</span> Ask about it
        </button>
        <button type="button" role="menuitem" className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold hover:bg-white/5" onClick={() => onExplain(term)}>
          <span aria-hidden>💡</span> Explain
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
