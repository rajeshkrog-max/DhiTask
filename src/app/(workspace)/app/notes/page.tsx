/** `/app/notes` — prepared chapters with personal notes. */
import { NotesList } from "@/components/app/notes";

export const metadata = { title: "Prepared notes" };

export default function NotesPage() {
  return <NotesList />;
}
