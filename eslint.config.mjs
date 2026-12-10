import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    files: ["src/components/**/*.{ts,tsx}", "src/app/(marketing)/**/*.{ts,tsx}", "src/app/(workspace)/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/db", "@/db/**", "@/server", "@/server/**", "@/storage", "@/storage/**"],
              message: "The frontend talks to /api/v1. It does not import the database, storage adapters, or server services.",
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
