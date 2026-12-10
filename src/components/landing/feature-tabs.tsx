/**
 * Feature switcher. Tabs follow the roving tabindex pattern so arrow keys
 * move the selection. Each panel pairs a short explanation with a live preview.
 */
"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useRef, useState } from "react";

import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { DhiChatPreview } from "@/components/landing/previews/dhi-chat-preview";
import { FlashcardPreview } from "@/components/landing/previews/flashcard-preview";
import { MasteryPreview } from "@/components/landing/previews/mastery-preview";
import { SchedulePreview } from "@/components/landing/previews/schedule-preview";
import { featureTabs } from "@/lib/landing-content";
import { cn } from "@/lib/utils";
import type { FeatureId } from "@/types/landing";

const previews = {
  plan: SchedulePreview,
  dhi: DhiChatPreview,
  cards: FlashcardPreview,
  mastery: MasteryPreview,
};

export function FeatureTabs() {
  const [active, setActive] = useState<FeatureId>("plan");
  const tabsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const current = featureTabs.find((tab) => tab.id === active) ?? featureTabs[0];
  const Preview = previews[current.id];

  function focusTab(index: number) {
    const next = featureTabs[index];
    if (!next) return;
    setActive(next.id);
    tabsRef.current[index]?.focus();
  }

  return (
    <section id="features" className="scroll-mt-24 bg-cream-deep py-20 md:py-28">
      <Container>
        <SectionHeading
          eyebrow="Features"
          title="Four ways Dhi stays with you."
          text="Switch the preview. Nothing here calls a model — it is the interaction the product will keep."
        />

        <div className="mt-10 rounded-[28px] border border-line bg-white p-3 sm:p-5 md:p-7">
          <div role="tablist" aria-label="DHIRISE features" className="grid grid-cols-2 gap-1 sm:grid-cols-4">
            {featureTabs.map((tab, index) => {
              const selected = tab.id === active;
              return (
                <button
                  key={tab.id}
                  ref={(node) => {
                    tabsRef.current[index] = node;
                  }}
                  id={`tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  className={cn(
                    "min-h-12 rounded-2xl px-2 text-sm font-extrabold leading-tight transition-colors",
                    selected ? "bg-ink text-cream" : "text-ink hover:bg-cream",
                  )}
                  onClick={() => setActive(tab.id)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                      event.preventDefault();
                      focusTab((index + 1) % featureTabs.length);
                    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                      event.preventDefault();
                      focusTab((index - 1 + featureTabs.length) % featureTabs.length);
                    } else if (event.key === "Home") {
                      event.preventDefault();
                      focusTab(0);
                    } else if (event.key === "End") {
                      event.preventDefault();
                      focusTab(featureTabs.length - 1);
                    }
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.id}
              id={`panel-${current.id}`}
              role="tabpanel"
              aria-labelledby={`tab-${current.id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="mt-6 grid items-start gap-8 lg:mt-8 lg:grid-cols-2 lg:gap-12"
            >
              <div className="min-w-0">
                <h3 className="font-serif text-[1.85rem] leading-tight tracking-[-0.03em] text-ink sm:text-4xl">
                  {current.title}
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-muted sm:text-base">{current.body}</p>
                <ul className="mt-5 space-y-2.5">
                  {current.points.map((point) => (
                    <li key={point} className="flex items-start gap-3 text-sm font-bold text-ink">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-forest" aria-hidden />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="min-w-0">
                <Preview />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </Container>
    </section>
  );
}
