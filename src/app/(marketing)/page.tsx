/**
 * Marketing home page. Composed of server and client sections.
 * No data fetching — the sample plan is local content.
 */
import { CtaBand } from "@/components/landing/cta-band";
import { ExamsStrip } from "@/components/landing/exams-strip";
import { Faq } from "@/components/landing/faq";
import { FeatureTabs } from "@/components/landing/feature-tabs";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Pricing } from "@/components/landing/pricing";

export default function HomePage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <FeatureTabs />
      <ExamsStrip />
      <Pricing />
      <Faq />
      <CtaBand />
    </>
  );
}
