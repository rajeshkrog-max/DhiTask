/** `/app/courses` — moved: chapters live inside subjects now. */
import { redirect } from "next/navigation";

export default function CoursesPage() {
  redirect("/app/subjects");
}
