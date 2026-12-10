/**
 * Mastery decay and anti-farming XP, as a static preview of the
 * `mastery` and `xp_events` tables.
 */
import { masteryRows } from "@/lib/landing-content";

export function MasteryPreview() {
  return (
    <div className="rounded-[24px] bg-cream p-4 sm:p-5">
      <p className="text-sm font-extrabold text-ink">Concept mastery</p>
      <ul className="mt-4 space-y-4">
        {masteryRows.map((row) => (
          <li key={row.id}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 text-sm font-extrabold text-ink">{row.title}</p>
              <p className="shrink-0 text-xs font-bold tabular-nums text-muted">
                was {row.was}%
                <span className="ml-2 text-sm font-extrabold text-forest">{row.now}%</span>
              </p>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
              <div className="bar-fill h-full rounded-full bg-forest" style={{ width: `${row.now}%` }} />
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 space-y-2">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-white px-3 py-3">
          <p className="min-w-0 text-sm font-bold leading-snug text-ink">Finished Glycolysis with Dhi</p>
          <p className="shrink-0 text-sm font-extrabold tabular-nums text-forest">+12 XP</p>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/70 px-3 py-3">
          <p className="min-w-0 text-sm font-bold leading-snug text-muted">Reopened 2 min later</p>
          <p className="shrink-0 text-sm font-extrabold tabular-nums text-muted">+0 XP</p>
        </div>
      </div>
      <p className="mt-4 text-[13px] font-bold leading-relaxed text-muted">
        6-day streak. It marks a return. It does not mint XP, and the repeat review was already counted.
      </p>
    </div>
  );
}
