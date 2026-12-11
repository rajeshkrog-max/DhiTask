/**
 * `/app/courses/:courseId/plan` — sequential study plan.
 *
 * Params are read inside <Suspense> so the shell can stream first
 * (required with `cacheComponents`).
 */
import { Suspense } from "react";

import { PlanBoard } from "@/components/app/planner";

type Params = Promise<{ courseId: string }>;

export default function PlanPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <Resolved params={params} />
    </Suspense>
  );
}

async function Resolved({ params }: { params: Params }) {
  const { courseId } = await params;
  return <PlanBoard courseId={courseId} />;
}
