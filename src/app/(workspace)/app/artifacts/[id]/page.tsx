/**
 * `/app/artifacts/:id` — flashcards, quiz, or study guide.
 *
 * Params are read inside <Suspense> so the shell can stream first
 * (required with `cacheComponents`).
 */
import { Suspense } from "react";

import { ArtifactView } from "@/components/app/flashcards";

type Params = Promise<{ id: string }>;

export default function ArtifactPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <Resolved params={params} />
    </Suspense>
  );
}

async function Resolved({ params }: { params: Params }) {
  const { id } = await params;
  return <ArtifactView materialId={id} />;
}
