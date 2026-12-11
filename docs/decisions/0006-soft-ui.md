# 0006 — Soft UI (neumorphism) and Plus Jakarta Sans

- **Status:** accepted (refines 0001: palette and font change; layout rules stay)
- **Date:** 2026-12-11

## Context

After 0001 the app was clean but felt generic: flat white cards with
hairlines and the rounded Nunito font looked like many AI-built apps. The owner
asked for a soft, tactile, premium feel like neumorphic product UIs, and a
different font.

## Decision

- **Neumorphism, used with restraint.** The canvas is cool grey `#e9edf3`;
  surfaces are almost the same colour and are lifted by two shadows (white top
  left, blue-grey bottom right). Utilities in `globals.css`:
  `.neu` (raised card), `.neu-sm`, `.neu-in` / `.neu-in-sm` (pressed-in wells:
  inputs, progress tracks, icon wells), `.neu-key` (raised button that presses
  in when active, selected — `aria-pressed` — or current — `aria-current`),
  `.sun-key` (the one warm amber action per screen).
- Older screens still using `bg-surface` + `border-hairline` are lifted
  automatically by a `.workspace .bg-surface` rule, so the whole app changed
  skin without rewriting every screen.
- **Contrast stays readable**: text is dark slate (`#262a3d`, secondary
  `#454b63`, muted `#5c6279`) on the grey; important actions use the amber key,
  not just a shadow. Focus is a visible amber ring on inputs.
- **Font: Plus Jakarta Sans** (400–800) via `next/font/google`, replacing
  Nunito. Fraunces stays for marketing headings only.
- `overflow-x-clip` (not `hidden`) on the shell, so `position: sticky`
  (header, welcome composer) works.

## Consequences

- New screens should use `.neu*` utilities and tokens, not raw shadows.
- Dark (`bg-fg`) buttons on older screens still work; replace with
  `.neu-key`/`.sun-key` as screens are touched.
- Neumorphism can look washed out on cheap screens; keep borders off but keep
  text contrast and the amber key strong.
