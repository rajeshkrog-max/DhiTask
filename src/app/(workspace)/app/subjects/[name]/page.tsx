/** `/app/subjects/:name` — one subject's chapters. Params resolve inside <Suspense>. */
import { Suspense } from "react";

import { SubjectScreen } from "@/components/app/subjects";

type Params = Promise<{ name: string }>;

export default function SubjectPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <Resolved params={params} />
    </Suspense>
  );
}

async function Resolved({ params }: { params: Params }) {
  const { name } = await params;
  return <SubjectScreen name={decodeURIComponent(name)} />;
}
