/**
 * `/app/courses/:courseId/probe` — adaptive placement check.
 *
 * Params are read inside <Suspense> so the shell can stream first
 * (required with `cacheComponents`).
 */
import { Suspense } from "react";

import { PlacementCheck } from "@/components/app/probe";

type Params = Promise<{ courseId: string }>;

export default function ProbePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <Resolved params={params} />
    </Suspense>
  );
}

async function Resolved({ params }: { params: Params }) {
  const { courseId } = await params;
  return <PlacementCheck courseId={courseId} />;
}
