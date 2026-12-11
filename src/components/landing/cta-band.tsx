/**
 * Closing invitation. The primary action opens the sample plan. Copy is
 * The sample plan stays on this page. The workspace link opens the app.
 */
"use client";

import { Button } from "@/components/ui/button";
import { openSamplePlan } from "@/lib/open-sample-plan";

export function CtaBand() {
  return (
    <section id="start" className="scroll-mt-24 px-5 py-16 sm:px-8 md:py-24">
      <div className="mx-auto max-w-6xl rounded-[28px] bg-marigold px-6 py-12 text-center sm:px-12 md:py-16">
        <h2 className="mx-auto max-w-xl font-serif text-[2.15rem] leading-[1.08] tracking-[-0.03em] text-ink sm:text-5xl">
          Start with the chapter you have open.
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-ink-soft sm:text-lg">
          Walk the Biology plan on this page, or open the workspace to upload a PDF and study with Dhi.
          The local demo needs no signup.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button className="w-full sm:w-auto" onClick={openSamplePlan}>
            Build Your Study Plan
          </Button>
          <Button href="/app" variant="secondary" className="w-full sm:w-auto">
            Open the workspace
          </Button>
        </div>
      </div>
    </section>
  );
}
