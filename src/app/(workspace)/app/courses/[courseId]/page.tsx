/** `/app/courses/:courseId` — course map. */
import { CourseMap } from "@/components/app/course-map";

export default async function CoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return <CourseMap courseId={courseId} />;
}
