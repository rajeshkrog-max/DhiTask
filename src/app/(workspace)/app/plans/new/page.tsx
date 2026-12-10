/**
 * `/app/plans/new` — four-step study plan wizard.
 * `?course=` preselects a course.
 */
import { Suspense } from "react";

import { PlanWizard } from "@/components/app/planner";

export default function NewPlanPage({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-white/50">Opening the wizard…</p>}>
      <Wizard searchParams={searchParams} />
    </Suspense>
  );
}

async function Wizard({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const { course } = await searchParams;
  return <PlanWizard initialCourseId={course} />;
}
