/**
 * Root layout. Loads Fraunces and Nunito. The marketing route group adds the
 * warm header and footer. The workspace route group paints the dark app shell.
 * The skip link targets `#main`, which each group renders once.
 */
import type { Metadata, Viewport } from "next";
import { Fraunces, Nunito } from "next/font/google";
import type { ReactNode } from "react";

import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  display: "swap",
  style: ["normal", "italic"],
  axes: ["SOFT", "WONK", "opsz"],
  variable: "--font-fraunces",
});

const nunito = Nunito({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-nunito",
});

export const metadata: Metadata = {
  title: {
    default: "DHIRISE — Your AI study plan, led by Dhi",
    template: "%s · DHIRISE",
  },
  description:
    "DHIRISE turns a PDF, NCERT chapter, or coaching notes into a personal exam study plan. Learn with Dhi, the AI tutor for Indian students.",
  applicationName: "DHIRISE",
};

export const viewport: Viewport = {
  themeColor: "#FFB514",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${nunito.variable} h-full antialiased`}>
      <body className="min-h-full bg-cream font-sans text-ink antialiased">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
