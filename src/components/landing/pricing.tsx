/**
 * Preview prices in INR. Buttons jump to the closing band, which states
 * that Razorpay is not connected yet. Energy numbers match `energy_events`.
 */
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { CheckIcon } from "@/components/landing/icons";
import { pricingTiers } from "@/lib/landing-content";
import { cn } from "@/lib/utils";

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-24 py-20 md:py-28">
      <Container>
        <SectionHeading
          eyebrow="Pricing"
          title="Daily energy for new material. Studying stays unlimited."
          text="A material is one PDF, chapter, or notes file. Once it is in the plan, time with Dhi does not spend energy."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-3 md:gap-5">
          {pricingTiers.map((tier) => (
            <article
              key={tier.id}
              className={cn(
                "flex h-full min-w-0 flex-col rounded-[28px] border p-6 sm:p-7",
                tier.featured ? "border-forest bg-forest text-cream" : "border-line bg-white text-ink",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-serif text-3xl tracking-[-0.03em]">{tier.name}</h3>
                {tier.featured ? (
                  <span className="rounded-full bg-marigold px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink">
                    Most loved
                  </span>
                ) : null}
              </div>
              <p className={cn("mt-2 text-sm font-bold leading-relaxed", tier.featured ? "text-cream/80" : "text-muted")}>
                {tier.description}
              </p>
              <p className="mt-6 flex items-end gap-2">
                <span className="font-serif text-5xl leading-none tracking-[-0.04em] tabular-nums">{tier.price}</span>
                <span className={cn("pb-1 text-sm font-bold", tier.featured ? "text-cream/75" : "text-muted")}>
                  {tier.cadence}
                </span>
              </p>
              <p className="mt-5 font-serif text-4xl leading-none tabular-nums">{tier.materialsPerDay}</p>
              <p className={cn("mt-1 text-sm font-extrabold", tier.featured ? "text-marigold" : "text-forest")}>
                materials / day
              </p>
              <ul className="mt-6 space-y-2.5">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-sm font-bold leading-snug">
                    <span
                      className={cn(
                        "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
                        tier.featured ? "bg-marigold text-ink" : "bg-forest-soft text-forest",
                      )}
                    >
                      <CheckIcon className="size-3.5" />
                    </span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <Button
                href="#start"
                variant={tier.featured ? "cream" : "primary"}
                className="mt-7 w-full"
              >
                {tier.cta}
              </Button>
            </article>
          ))}
        </div>
        <p className="mt-5 text-sm font-bold text-muted">
          Preview prices. Billing is not connected in this release.
        </p>
      </Container>
    </section>
  );
}
