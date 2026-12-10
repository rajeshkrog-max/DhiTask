/** `/app/courses/:courseId/probe` — adaptive placement check. */
import { PlacementCheck } from "@/components/app/probe";

export default async function ProbePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return <PlacementCheck courseId={courseId} />;
}
