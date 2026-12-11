/**
 * "Report this question" — a small link under every practice question.
 *
 * Opens a short list of reasons and posts
 * `POST /api/v1/questions/:id/report`. The server hides the question for
 * this student from then on; reports feed the quality numbers
 * (docs/QUALITY.md). The current question stays on screen so the student
 * can still answer or skip it.
 */
"use client";

import { useState } from "react";

import { announce, api } from "@/components/app/api";
import { Icon } from "@/components/app/marks";

const REASONS = [
  { id: "wrong_answer", label: "The marked answer is wrong" },
  { id: "two_correct", label: "More than one option is correct" },
  { id: "confusing", label: "The question is confusing" },
  { id: "not_in_notes", label: "This is not in my notes" },
  { id: "other", label: "Something else" },
] as const;

export function ReportQuestion({ questionId }: { questionId: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");

  async function send(reason: (typeof REASONS)[number]["id"]) {
    setState("sending");
    try {
      await api(`/api/v1/questions/${questionId}/report`, { method: "POST", body: JSON.stringify({ reason }) });
      setState("done");
      setOpen(false);
      announce("Thanks. Dhi will learn from this.");
    } catch {
      setState("idle");
      announce("Could not send the report. Try again.");
    }
  }

  if (state === "done") {
    return <p className="text-sm font-bold text-fg-3">Reported. You won&apos;t see this question again.</p>;
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-sm font-black text-fg-3 underline-offset-4 hover:text-fg hover:underline"
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name="flag" className="size-4" /> Report
      </button>
      {open ? (
        <>
          <button type="button" aria-label="Close report menu" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <div role="menu" className="rise-in absolute bottom-8 right-0 z-40 w-72 overflow-hidden rounded-2xl border border-hairline bg-surface p-1.5 shadow-[0_16px_40px_rgba(30,31,51,0.16)]">
            <p className="px-3 pb-1 pt-1.5 text-xs font-black uppercase tracking-wide text-fg-3">What&apos;s wrong?</p>
            {REASONS.map((reason) => (
              <button
                key={reason.id}
                type="button"
                role="menuitem"
                disabled={state === "sending"}
                className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-extrabold hover:bg-chip disabled:opacity-50"
                onClick={() => void send(reason.id)}
              >
                {reason.label}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
