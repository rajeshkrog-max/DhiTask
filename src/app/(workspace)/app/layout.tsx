/**
 * Signed-in frame: sidebar, mobile nav, energy and streak.
 * The local demo session needs no cookie.
 */
import { Suspense, type ReactNode } from "react";

import { Shell } from "@/components/app/shell";

export const metadata = { title: "Dhi" };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#121212]" />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
