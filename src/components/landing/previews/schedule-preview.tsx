/**
 * Feature-tab preview of backward scheduling. The switch shows the same
 * week after a missed day, so the reflow is visible without a backend.
 */
"use client";

import { useState } from "react";

import { catchUpSchedule, onTrackSchedule } from "@/lib/landing-content";
import { cn } from "@/lib/utils";

const toneClass = {
  today: "bg-forest text-cream",
  next: "bg-cream-deep text-ink",
  moved: "bg-marigold text-ink",
  skipped: "bg-white text-muted",
} as const;

export function SchedulePreview() {
  const [missed, setMissed] = useState(false);
  const rows = missed ? catchUpSchedule : onTrackSchedule;

  return (
    <div className="rounded-[24px] bg-cream p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-extrabold text-ink">This week</p>
        <button
          type="button"
          role="switch"
          aria-checked={missed}
          className="flex items-center gap-2 text-sm font-extrabold text-ink"
          onClick={() => setMissed((value) => !value)}
        >
          <span
            className={cn(
              "relative h-6 w-11 rounded-full transition-colors",
              missed ? "bg-forest" : "bg-ink/15",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 size-5 rounded-full bg-white transition-transform",
                missed ? "translate-x-5" : "translate-x-0.5",
              )}
            />
          </span>
          Missed a day
        </button>
      </div>
      <ul className="mt-4 space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl bg-white px-3.5 py-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-forest">{row.when}</p>
              <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold", toneClass[row.tone])}>
                {row.tone === "today" ? "Today" : row.tone === "skipped" ? "Skipped" : row.tone === "moved" ? "Moved" : "Next"}
              </span>
            </div>
            <p className="mt-1 text-sm font-extrabold text-ink">{row.title}</p>
            <p className="text-[13px] font-bold text-muted">{row.detail}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[13px] font-bold leading-relaxed text-muted">
        {missed
          ? "Enzymes comes back as a short catch-up. Glycolysis shrinks. The cycle moves to Friday instead of crowding tonight."
          : "Two concepts today, cards tomorrow, a short quiz on Saturday. The exam is still 14 days out."}
      </p>
    </div>
  );
}
