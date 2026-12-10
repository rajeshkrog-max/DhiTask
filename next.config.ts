/**
 * Next.js config.
 * `cacheComponents` is the Next.js 16 default. The marketing page is static
 * and does not opt into `"use cache"`. The Tailwind loader is required so
 * Turbopack compiles `globals.css`.
 */
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
