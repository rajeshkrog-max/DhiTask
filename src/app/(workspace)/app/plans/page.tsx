/** `/app/plans` — moved: the calendar is the plan now. */
import { redirect } from "next/navigation";

export default function PlansPage() {
  redirect("/app/calendar");
}
