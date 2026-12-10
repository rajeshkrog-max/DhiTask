/**
 * Opening band. Marigold field, the promise, and the sample plan card.
 * The primary action opens Glycolysis on the card rather than a signup
 * form. Start Free in the header opens the full workspace.
 */
"use client";

import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { StudyPlanCard } from "@/components/landing/study-plan-card";
import { openSamplePlan } from "@/lib/open-sample-plan";

export function Hero() {
  return (
    <section id="top" className="hero-wash relative overflow-hidden pb-16 pt-24 sm:pb-20 lg:pb-24 lg:pt-28">
      <Container className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(300px,420px)] lg:gap-16">
        <div className="rise-in min-w-0 max-w-xl">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/75 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] text-forest">
            <span className="size-1.5 rounded-full bg-forest" aria-hidden />
            For Indian exams
          </p>
          <h1 className="mt-5 font-serif text-[2.65rem] leading-[1.02] tracking-[-0.035em] text-ink sm:text-6xl lg:text-[4.15rem] lg:leading-[0.98]">
            Your AI
            <br />
            study plan,
            <br />
            <span className="italic text-forest">led by Dhi.</span>
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-ink-soft sm:text-lg">
            Turn any PDF, NCERT chapter, or coaching notes into a personal exam plan. Dhi schedules it
            backward from the paper — then teaches you, one concept at a time.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button className="w-full sm:w-auto" onClick={openSamplePlan}>
              Build Your Study Plan
            </Button>
            <Button href="#how-it-works" variant="secondary" className="w-full sm:w-auto">
              See How Dhi Works
            </Button>
          </div>
          <p className="mt-4 text-sm font-bold text-ink/75">
            The Biology plan on this page is live.{" "}
            <a href="/app" className="underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
              Open the full workspace
            </a>
            .
          </p>
        </div>
        <div className="rise-in flex min-w-0 justify-center lg:justify-end" style={{ animationDelay: "120ms" }}>
          <StudyPlanCard />
        </div>
      </Container>
    </section>
  );
}
