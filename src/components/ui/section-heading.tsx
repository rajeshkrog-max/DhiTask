/**
 * Shared section title. `tone="cream"` is for the forest exam band.
 */
import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  text,
  tone = "ink",
  align = "left",
}: {
  eyebrow: string;
  title: string;
  text?: string;
  tone?: "ink" | "cream";
  align?: "left" | "center";
}) {
  const cream = tone === "cream";
  return (
    <div className={cn(align === "center" && "mx-auto max-w-2xl text-center")}>
      <p
        className={cn(
          "text-xs font-extrabold uppercase tracking-[0.18em]",
          cream ? "text-marigold" : "text-forest",
        )}
      >
        {eyebrow}
      </p>
      <h2
        className={cn(
          "mt-3 max-w-xl font-serif text-[2.15rem] leading-[1.08] tracking-[-0.03em] sm:text-5xl",
          align === "center" && "mx-auto",
          cream ? "text-cream" : "text-ink",
        )}
      >
        {title}
      </h2>
      {text ? (
        <p
          className={cn(
            "mt-4 max-w-xl text-base leading-relaxed sm:text-lg",
            align === "center" && "mx-auto",
            cream ? "text-cream/80" : "text-muted",
          )}
        >
          {text}
        </p>
      ) : null}
    </div>
  );
}
