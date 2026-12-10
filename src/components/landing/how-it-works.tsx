/**
 * Three-step explanation. Static on purpose — the interactions live in
 * the hero card and the feature tabs.
 */
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { CalendarIcon, SparkIcon, UploadIcon } from "@/components/landing/icons";
import { howSteps } from "@/lib/landing-content";

const icons = [UploadIcon, CalendarIcon, SparkIcon];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-24 py-20 md:py-28">
      <Container>
        <SectionHeading
          eyebrow="How DHIRISE works"
          title="From a PDF to a plan you can finish."
          text="Three steps. Dhi stays with the material you brought, and with the date on the admit card."
        />
        <ol className="mt-10 grid gap-4 md:mt-14 md:grid-cols-3 md:gap-6">
          {howSteps.map((step, index) => {
            const Icon = icons[index] ?? UploadIcon;
            return (
              <li
                key={step.id}
                className="flex h-full flex-col rounded-[24px] border border-line bg-white p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="grid size-11 place-items-center rounded-full bg-marigold text-ink">
                    <Icon className="size-5" />
                  </span>
                  <span className="font-serif text-2xl tracking-[-0.04em] text-ink/25">{step.index}</span>
                </div>
                <h3 className="mt-5 font-serif text-[1.55rem] leading-tight tracking-[-0.03em] text-ink">
                  {step.title}
                </h3>
                <p className="mt-3 flex-1 text-[15px] leading-relaxed text-muted">{step.body}</p>
                <p className="mt-6 border-t border-line pt-4 text-sm font-extrabold text-forest">{step.example}</p>
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}
