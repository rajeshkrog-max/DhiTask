# 0001 — Bright, focused student UI

- **Status:** accepted; palette and font refined by [0006](0006-soft-ui.md)
- **Date:** 2026-12-11

## Context

The first workspace was dark, dense and button-heavy. Every topic row showed
seven equal actions; headings mixed a serif display font with a sans body;
icons were emoji. Testers described it as cluttered and not "premium".
DHIRISE's users are school and college students who need a calm screen with
one obvious next step, used daily on phones.

## Decision

- Light, friendly palette: white surfaces on `#f6f7fb`, sun-yellow (`#ffc23d`,
  the Dhi mascot colour) for the one primary action, indigo for secondary
  actions, mint for progress, clay for "needs work". Tokens live in
  `src/app/globals.css` under `@theme`.
- One font family (Nunito) everywhere in the app; weight, not a second
  typeface, creates hierarchy.
- One primary action per screen or card; secondary actions go into a "⋯" menu.
- Stroke icon set (`Icon` in `src/components/app/marks.tsx`), no emoji in chrome.
- Learning sessions are full-screen (no sidebar) with visible steps.
- Motion is short and purposeful (`rise-in`, `msg-in`, typing dots) and is
  disabled under `prefers-reduced-motion`.

## Consequences

- New screens must use the tokens, not raw hex values.
- The marketing page keeps its own cream/marigold look; the colours are close
  enough to feel like one brand.
- A dark mode is not offered for now; adding one later means adding a second
  value per token, not rewriting components.
