/**
 * Interactive sample of a DHIRISE study plan.
 *
 * All state is local. Clicking a node opens a concept preview; the finished
 * days toggle reveals the two completed sessions. "Build Your Study Plan"
 * dispatches `dhirise:open-sample`, which selects Glycolysis.
 * The winding line is measured from the node icons so it stays aligned
 * when titles wrap.
 */
"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { CardsIcon, ChatIcon, CheckIcon, ChevronIcon, CloseIcon } from "@/components/landing/icons";
import { finishedDays, planNodes } from "@/lib/landing-content";
import { OPEN_SAMPLE_PLAN_EVENT } from "@/lib/open-sample-plan";
import { cn } from "@/lib/utils";

export function StudyPlanCard() {
  const [showFinished, setShowFinished] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const finishedPanelId = useId();

  useEffect(() => {
    const open = () => setActiveId("glycolysis");
    window.addEventListener(OPEN_SAMPLE_PLAN_EVENT, open);
    return () => window.removeEventListener(OPEN_SAMPLE_PLAN_EVENT, open);
  }, []);

  useEffect(() => {
    if (!activeId) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => {
      document.getElementById("concept-preview")?.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "nearest",
      });
    }, 40);
    return () => window.clearTimeout(timer);
  }, [activeId]);

  useLayoutEffect(() => {
    const list = listRef.current;
    const path = pathRef.current;
    if (!list || !path) return;

    const measure = () => {
      const icons = list.querySelectorAll<HTMLElement>("[data-node-icon]");
      if (icons.length < 2) return;
      const bounds = list.getBoundingClientRect();
      const centers = Array.from(icons).map((icon) => {
        const box = icon.getBoundingClientRect();
        return {
          x: box.left - bounds.left + box.width / 2,
          y: box.top - bounds.top + box.height / 2,
        };
      });
      let d = `M ${centers[0].x} ${centers[0].y}`;
      for (let index = 1; index < centers.length; index += 1) {
        const previous = centers[index - 1];
        const current = centers[index];
        const midY = (previous.y + current.y) / 2;
        d += ` C ${previous.x} ${midY}, ${current.x} ${midY}, ${current.x} ${current.y}`;
      }
      path.setAttribute("d", d);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    const fonts = document.fonts?.ready.then(measure);
    return () => {
      observer.disconnect();
      void fonts;
    };
  }, []);

  return (
    <article
      id="plan-preview"
      aria-label="Sample Biology study plan for NEET Class 12"
      className="scroll-mt-28 w-full max-w-[420px] rounded-[28px] border border-ink/10 bg-white p-4 shadow-[0_30px_70px_-36px_rgba(72,42,0,0.55),0_10px_24px_-16px_rgba(24,24,27,0.25)] sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-serif text-[1.7rem] leading-none tracking-[-0.03em] text-ink">Biology</p>
          <p className="mt-1.5 text-sm font-bold text-muted">Class 12 · personal plan</p>
        </div>
        <span className="shrink-0 rounded-full bg-forest-soft px-3 py-1 text-xs font-extrabold tracking-wide text-forest">
          NEET
        </span>
      </div>

      <p className="mt-4 text-sm font-extrabold text-ink">
        Exam in 14 days
        <span className="font-bold text-muted"> · Thu, 24 Dec</span>
      </p>

      <div className="mt-3 flex items-center gap-3">
        <div
          className="h-2.5 flex-1 overflow-hidden rounded-full bg-cream-deep"
          role="progressbar"
          aria-valuenow={6}
          aria-valuemin={0}
          aria-valuemax={30}
          aria-label="6 of 30 concepts done"
        >
          <div className="bar-fill h-full w-1/5 rounded-full bg-forest" />
        </div>
        <p className="shrink-0 text-sm font-extrabold tabular-nums text-ink">6 of 30 done</p>
      </div>

      <button
        type="button"
        className="mx-auto mt-4 flex h-10 items-center gap-2 rounded-full bg-cream px-4 text-sm font-extrabold text-ink-soft transition-colors hover:bg-cream-deep"
        aria-expanded={showFinished}
        aria-controls={finishedPanelId}
        onClick={() => setShowFinished((value) => !value)}
      >
        {showFinished ? "Hide finished days" : "Show 2 finished days"}
        <ChevronIcon className={cn("size-4 transition-transform duration-200", showFinished && "rotate-180")} />
      </button>

      <AnimatePresence initial={false}>
        {showFinished ? (
          <motion.div
            id={finishedPanelId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="overflow-hidden"
          >
            <ul className="space-y-2 pt-3">
              {finishedDays.map((day) => (
                <li key={day.id} className="flex items-center gap-3 rounded-2xl bg-forest-soft px-3 py-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-forest text-cream">
                    <CheckIcon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-extrabold uppercase tracking-[0.12em] text-forest">
                      {day.date}
                    </span>
                    <span className="block text-sm font-extrabold text-ink">{day.title}</span>
                  </span>
                  <span className="ml-auto shrink-0 text-right text-xs font-bold leading-tight text-muted">
                    Done
                    <span className="mt-0.5 block font-semibold">{day.meta.split(" · ")[0]}</span>
                  </span>
                </li>
              ))}
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="mt-4 flex h-12 items-center rounded-full border border-line bg-paper px-4 text-[15px] font-extrabold text-ink">
        Thu, 10 Dec
      </div>

      <ol ref={listRef} className="relative mt-4 flex flex-col gap-4">
        <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          <path ref={pathRef} fill="none" stroke="#1D4937" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
        </svg>
        {planNodes.map((node) => {
          const selected = node.id === activeId;
          const end = node.align === "end";
          return (
            <li key={node.id} className="relative z-10">
              <button
                type="button"
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl px-1 py-1 text-left",
                  end && "flex-row-reverse text-right",
                )}
                aria-expanded={selected}
                aria-controls="concept-preview"
                onClick={() => setActiveId((current) => (current === node.id ? null : node.id))}
              >
                <span
                  data-node-icon
                  className={cn(
                    "grid size-12 shrink-0 place-items-center rounded-full border",
                    node.kicker
                      ? "border-ink bg-ink text-cream"
                      : "border-line bg-cream-deep text-ink",
                    selected && "ring-2 ring-forest ring-offset-2 ring-offset-white",
                  )}
                >
                  {node.kind === "learn" ? <ChatIcon className="size-5" /> : <CardsIcon className="size-5" />}
                </span>
                <span
                  className={cn(
                    "relative z-10 min-w-0 max-w-[16rem] rounded-2xl px-2.5 py-1.5",
                    selected ? "bg-cream" : "bg-white",
                  )}
                >
                  {node.kicker ? (
                    <span className="block text-[11px] font-extrabold uppercase tracking-[0.14em] text-forest">
                      {node.kicker}
                    </span>
                  ) : null}
                  <span className="block font-serif text-[1.05rem] leading-snug tracking-[-0.02em] text-ink">
                    {node.title}
                  </span>
                  <span className="mt-0.5 block text-[13px] font-bold text-muted">{node.meta}</span>
                </span>
              </button>
              <AnimatePresence initial={false}>
                {selected ? (
                  <motion.div
                    id="concept-preview"
                    role="region"
                    aria-label={`${node.title} preview`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.28 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2 rounded-[20px] bg-ink p-4 text-cream">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-marigold">
                            Concept preview
                          </p>
                          <p className="mt-1 font-serif text-[1.35rem] leading-none tracking-[-0.03em]">
                            {node.title}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10"
                          aria-label="Close preview"
                          onClick={() => setActiveId(null)}
                        >
                          <CloseIcon className="size-4" />
                        </button>
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-cream/85">{node.preview}</p>
                      <p className="mt-3 inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-extrabold text-marigold">
                        {node.citation}
                      </p>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </li>
          );
        })}
      </ol>

      <div className="mt-3 flex items-center gap-3 text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted">
        <span className="h-px flex-1 bg-line" />
        Fri, 11 Dec
        <span className="h-px flex-1 bg-line" />
      </div>
    </article>
  );
}
