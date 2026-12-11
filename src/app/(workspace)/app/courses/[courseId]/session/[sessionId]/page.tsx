/**
 * `/app/courses/:courseId/session/:sessionId` — Learn with Dhi.
 *
 * Params are read inside <Suspense> so the shell can stream first
 * (required with `cacheComponents`).
 */
import { Suspense } from "react";

import { LearnSession } from "@/components/app/learn";

type Params = Promise<{ courseId: string; sessionId: string }>;

export default function SessionPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <Resolved params={params} />
    </Suspense>
  );
}

async function Resolved({ params }: { params: Params }) {
  const { courseId, sessionId } = await params;
  return <LearnSession courseId={courseId} sessionId={sessionId} />;
}
