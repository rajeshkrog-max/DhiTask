/**
 * Exam tracks DHIRISE is aimed at. Names only — no board logos, no claim
 * of affiliation.
 */
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { exams } from "@/lib/landing-content";

export function ExamsStrip() {
  return (
    <section id="exams" className="scroll-mt-24 bg-forest py-20 text-cream md:py-28">
      <Container>
        <SectionHeading
          tone="cream"
          eyebrow="Exams"
          title="Built for the papers Indian students sit."
          text="Boards, entrance tests, and semester exams. Bring the syllabus you were given."
        />
        <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
          {exams.map((exam) => (
            <li key={exam.id} className="min-w-0 rounded-[20px] bg-white px-4 py-5 text-ink">
              <p className="font-serif text-[1.65rem] leading-none tracking-[-0.03em]">{exam.name}</p>
              <p className="mt-2 text-sm font-bold leading-snug text-muted">{exam.detail}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
