/** `/app/notes/:chapterId` — read a chapter's personal notes (in the app). */
import { Suspense } from "react";

import { NotesReader } from "@/components/app/notes";

type Params = Promise<{ chapterId: string }>;

export default function NotesReaderPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <Resolved params={params} />
    </Suspense>
  );
}

async function Resolved({ params }: { params: Params }) {
  const { chapterId } = await params;
  return <NotesReader chapterId={chapterId} />;
}
