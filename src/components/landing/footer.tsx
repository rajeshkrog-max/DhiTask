/**
 * Site footer. In-page links only — there is no privacy policy to pretend
 * exists before accounts do. The independence line keeps exam names from
 * reading as endorsements.
 */
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/landing/logo";
import { navLinks } from "@/lib/landing-content";

export function Footer() {
  return (
    <footer className="bg-ink text-cream">
      <Container className="grid gap-10 py-12 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] sm:py-14">
        <div className="min-w-0">
          <Logo tone="cream" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/75">
            DHIRISE is a study platform for Indian students. Dhi is the tutor who reads your notes and
            stays until the paper.
          </p>
        </div>
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-marigold">Product</p>
          <ul className="mt-3">
            {navLinks.map((link) => (
              <li key={link.href}>
                <a href={link.href} className="inline-flex py-1.5 text-sm font-bold text-cream/85 hover:text-cream">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-marigold">This release</p>
          <ul className="mt-3 text-sm font-bold leading-relaxed text-cream/85">
            <li className="py-1.5">Landing page only</li>
            <li className="py-1.5">No account yet</li>
            <li className="py-1.5">No notes are uploaded</li>
          </ul>
        </div>
      </Container>
      <Container className="border-t border-white/10 py-5">
        <p className="text-xs font-bold leading-relaxed text-cream/60">
          © 2026 DHIRISE. Independent study product — not affiliated with CBSE, ICSE,
          NTA, or UPSC.
        </p>
      </Container>
    </footer>
  );
}
