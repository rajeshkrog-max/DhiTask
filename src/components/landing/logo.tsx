/**
 * DHIRISE mark and wordmark.
 *
 * The mark is a rising sun over a page rule — Dhi as light on the notes,
 * not a graduation cap. `tone` only recolors the word; the mark stays
 * forest and marigold so it reads on cream and on the ink footer.
 */
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={cn("size-9 shrink-0", className)} aria-hidden>
      <rect width="36" height="36" rx="11" fill="#1D4937" />
      <path
        d="M7.5 23.8c2.2-6.1 5.7-9.2 10.5-9.2s8.3 3.1 10.5 9.2"
        stroke="#FFB514"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="18" cy="13" r="2.7" fill="#FFB514" />
      <path d="M11 27.2h14" stroke="#F9F7EC" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({
  tone = "ink",
  className,
}: {
  tone?: "ink" | "cream";
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className="size-8 sm:size-9" />
      <span
        className={cn(
          "font-serif text-[1.15rem] font-semibold leading-none tracking-[-0.04em] sm:text-[1.3rem]",
          tone === "cream" ? "text-cream" : "text-ink",
        )}
      >
        DHIRISE
      </span>
    </span>
  );
}
