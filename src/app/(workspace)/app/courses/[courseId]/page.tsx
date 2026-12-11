/**
 * `/app/courses/:courseId` — course map.
 *
 * Params are read inside <Suspense> so the shell can stream first
 * (required with `cacheComponents`).
 */
import { Suspense } from "react";

import { CourseMap } from "@/components/app/course-map";

type Params = Promise<{ courseId: string }>;

export default function CoursePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <Resolved params={params} />
    </Suspense>
  );
}

async function Resolved({ params }: { params: Params }) {
  const { courseId } = await params;
  return <CourseMap courseId={courseId} />;
}
