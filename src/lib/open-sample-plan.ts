/**
 * Opens the hero study-plan preview from any call to action.
 *
 * The landing page has no account system yet. "Build Your Study Plan"
 * scrolls to the sample Biology plan and asks the card to reveal the
 * Glycolysis concept. Safe to import from client components; it only
 * touches `window` when the visitor clicks.
 */
export const OPEN_SAMPLE_PLAN_EVENT = "dhirise:open-sample";

export function openSamplePlan(): void {
  const node = document.getElementById("plan-preview");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  node?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  window.dispatchEvent(new CustomEvent(OPEN_SAMPLE_PLAN_EVENT));
}
