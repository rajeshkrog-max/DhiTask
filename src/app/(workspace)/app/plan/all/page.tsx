/** `/app/plan/all` — plan every subject: exam date, chapters, balance (docs/PRODUCT_FLOW.md §4). */
import { PlanAll } from "@/components/app/plan-all";

export const metadata = { title: "Plan with Dhi" };

export default function PlanAllPage() {
  return <PlanAll />;
}
