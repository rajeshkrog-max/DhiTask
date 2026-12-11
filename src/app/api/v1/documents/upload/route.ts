/**
 * POST /api/v1/documents/upload
 * Multipart: file; optional examTrack (default cbse), examDate (default
 * 30 days out), title, subject, courseId (add the file to that chapter).
 * Stores the PDF, extracts pages (OCR for scanned/handwritten pages when an
 * AI key is set), and builds the course. Does not spend energy.
 */
import { connection } from "next/server";

import { requireUser } from "@/server/auth/session";
import { jsonError, respond } from "@/server/http";
import { uploadPdf } from "@/server/services/upload";
import { addDays, kolkataDate } from "@/lib/dates";
import { examTrackSchema, daySchema } from "@/server/validators";

/** OCR and the AI course builder can take a minute or two on long or handwritten PDFs. */
export const maxDuration = 300;

export async function POST(request: Request) {
  await connection();
  const user = await requireUser();
  if (!user.ok) return respond(user);
  const form = await request.formData();
  const file = form.get("file");
  const track = examTrackSchema.safeParse(String(form.get("examTrack") || "cbse"));
  const examDate = daySchema.safeParse(String(form.get("examDate") || addDays(kolkataDate(), 30)));
  if (!(file instanceof File)) return jsonError("invalid_input", "Choose a PDF to upload.", 400);
  if (!track.success) return jsonError("invalid_input", "Choose an exam: CBSE, ICSE, NEET, JEE, UPSC, or University.", 400);
  if (!examDate.success) return jsonError("invalid_input", "Choose an exam date.", 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const title = form.get("title");
  const subject = form.get("subject");
  const courseId = form.get("courseId");
  return respond(
    await uploadPdf({
      userId: user.data.id,
      fileName: file.name || "notes.pdf",
      bytes,
      examTrack: track.data,
      examDate: examDate.data,
      title: typeof title === "string" && title ? title : undefined,
      subject: typeof subject === "string" && subject ? subject : undefined,
      courseId: typeof courseId === "string" && courseId ? courseId : undefined,
    }),
  );
}
