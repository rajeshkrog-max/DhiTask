/**
 * `/app/courses/:courseId` — the chapter page (in the app a course is a chapter).
 *
 * Params are read inside <Suspense> so the shell can stream first
 * (required with `cacheComponents`).
 */
import { Suspense } from "react";

import { ChapterScreen } from "@/components/app/chapter";

type Params = Promise<{ courseId: string }>;

export default function ChapterPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <Resolved params={params} />
    </Suspense>
  );
}

async function Resolved({ params }: { params: Params }) {
  const { courseId } = await params;
  return <ChapterScreen courseId={courseId} />;
}
