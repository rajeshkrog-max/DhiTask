/**
 * Unknown routes. Keeps the same type and palette as the landing page
 * so a bad link does not drop the visitor onto an unstyled Next default.
 */
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-[70vh] place-items-center px-5 py-28 text-center">
      <div className="max-w-md">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-forest">404</p>
        <h1 className="mt-3 font-serif text-4xl tracking-[-0.03em] text-ink sm:text-5xl">
          This page is not on the plan.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted">
          The link does not match a section of DHIRISE. The study plan is still on the home page.
        </p>
        <Button href="/" className="mt-7">
          Back to DHIRISE
        </Button>
      </div>
    </div>
  );
}
