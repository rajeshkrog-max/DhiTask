/** `/app/courses/:courseId/exam` — short whole-course paper. */
import { Suspense } from "react";

import { ExamRunner } from "@/components/app/screens";

export default async function CourseExamPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return (
    <Suspense fallback={<p className="p-6 text-sm text-white/50">Building the paper…</p>}>
      <ExamRunner courseId={courseId} />
    </Suspense>
  );
}
