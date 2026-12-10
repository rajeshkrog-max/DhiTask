/** `/app/courses/:courseId/session/:sessionId` — Learn with Dhi. */
import { Suspense } from "react";

import { LearnSession } from "@/components/app/learn";

export default async function SessionPage({ params }: { params: Promise<{ courseId: string; sessionId: string }> }) {
  const { courseId, sessionId } = await params;
  return (
    <Suspense fallback={<p className="p-6 text-sm text-white/50">Opening Dhi…</p>}>
      <LearnSession courseId={courseId} sessionId={sessionId} />
    </Suspense>
  );
}
