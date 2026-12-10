/** `/app/courses/:courseId/plan` — sequential study plan. */
import { PlanBoard } from "@/components/app/planner";

export default async function PlanPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return <PlanBoard courseId={courseId} />;
}
