/**
 * `/app/courses/:courseId/exam` — short whole-course paper.
 *
 * Params are read inside <Suspense> so the shell can stream first
 * (required with `cacheComponents`).
 */
import { Suspense } from "react";

import { ExamRunner } from "@/components/app/screens";

type Params = Promise<{ courseId: string }>;

export default function CourseExamPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <Resolved params={params} />
    </Suspense>
  );
}

async function Resolved({ params }: { params: Params }) {
  const { courseId } = await params;
  return <ExamRunner courseId={courseId} />;
}
