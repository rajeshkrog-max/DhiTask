/**
 * Marketing chrome. The landing page keeps the warm header and footer.
 * Workspace routes live in a different group so they do not inherit this.
 */
import type { ReactNode } from "react";

import { Footer } from "@/components/landing/footer";
import { Header } from "@/components/landing/header";
import { MotionProvider } from "@/components/landing/motion-provider";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <MotionProvider>
      <div className="flex min-h-full flex-col bg-cream text-ink">
        <Header />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
      </div>
    </MotionProvider>
  );
}
