/**
 * POST /api/v1/documents/upload
 * Multipart: file, examTrack, examDate, optional title.
 * Stores the PDF, extracts pages (OCR for scanned/handwritten pages when an
 * AI key is set), and builds the course. Does not spend energy.
 */
import { connection } from "next/server";

import { requireUser } from "@/server/auth/session";
import { jsonError, respond } from "@/server/http";
import { uploadPdf } from "@/server/services/upload";
import { examTrackSchema, daySchema } from "@/server/validators";

/** OCR and the AI course builder can take a minute or two on long or handwritten PDFs. */
export const maxDuration = 300;

export async function POST(request: Request) {
  await connection();
  const user = await requireUser();
  if (!user.ok) return respond(user);
  const form = await request.formData();
  const file = form.get("file");
  const track = examTrackSchema.safeParse(String(form.get("examTrack") ?? ""));
  const examDate = daySchema.safeParse(String(form.get("examDate") ?? ""));
  if (!(file instanceof File)) return jsonError("invalid_input", "Choose a PDF to upload.", 400);
  if (!track.success) return jsonError("invalid_input", "Choose an exam: CBSE, ICSE, NEET, JEE, UPSC, or University.", 400);
  if (!examDate.success) return jsonError("invalid_input", "Choose an exam date.", 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const title = form.get("title");
  return respond(
    await uploadPdf({
      userId: user.data.id,
      fileName: file.name || "notes.pdf",
      bytes,
      examTrack: track.data,
      examDate: examDate.data,
      title: typeof title === "string" ? title : undefined,
    }),
  );
}
