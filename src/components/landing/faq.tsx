/**
 * One-at-a-time accordion. The first answer is open so the control is
 * obvious without forcing every visitor to click.
 */
"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";

import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { ChevronIcon } from "@/components/landing/icons";
import { faqs } from "@/lib/landing-content";
import { cn } from "@/lib/utils";

export function Faq() {
  const [openId, setOpenId] = useState<string>(faqs[0]?.id ?? "");

  return (
    <section id="faq" className="scroll-mt-24 bg-cream-deep py-20 md:py-28">
      <Container>
        <SectionHeading
          eyebrow="FAQ"
          title="Questions students ask first."
          align="center"
        />
        <div className="mx-auto mt-10 max-w-3xl space-y-3">
          {faqs.map((item) => {
            const open = item.id === openId;
            return (
              <div key={item.id} className="rounded-[20px] border border-line bg-white">
                <h3>
                  <button
                    type="button"
                    className="flex w-full items-start justify-between gap-4 px-4 py-4 text-left sm:px-5"
                    aria-expanded={open}
                    aria-controls={`faq-${item.id}`}
                    onClick={() => setOpenId(open ? "" : item.id)}
                  >
                    <span className="text-[15px] font-extrabold leading-snug text-ink sm:text-base">
                      {item.question}
                    </span>
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-cream text-ink">
                      <ChevronIcon className={cn("size-4 transition-transform duration-200", open && "rotate-180")} />
                    </span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {open ? (
                    <motion.div
                      id={`faq-${item.id}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <p className="px-4 pb-5 text-sm leading-relaxed text-muted sm:px-5 sm:text-[15px]">
                        {item.answer}
                      </p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
