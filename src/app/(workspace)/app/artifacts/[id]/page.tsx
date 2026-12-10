/** `/app/artifacts/:id` — flashcards, quiz, or study guide. */
import { Suspense } from "react";

import { ArtifactView } from "@/components/app/flashcards";

export default async function ArtifactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<p className="p-6 text-sm text-white/50">Opening material…</p>}>
      <ArtifactView materialId={id} />
    </Suspense>
  );
}
