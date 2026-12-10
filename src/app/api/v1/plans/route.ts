/** GET /api/v1/plans — every plan on the account, active ones first. */
import { connection } from "next/server";

import { getRepository } from "@/db";
import { withUser } from "@/server/guard";


export async function GET() {
  await connection();
  return withUser(async (user) => {
    const repo = await getRepository();
    const plans = await repo.listPlans(user.id);
    const courses = await repo.listCourses(user.id);
    return {
      ok: true,
      data: plans
        .map((plan) => ({
          id: plan.id,
          courseId: plan.courseId,
          courseTitle: courses.find((course) => course.id === plan.courseId)?.title ?? plan.title,
          status: plan.status,
          examDate: plan.examDate,
          goal: plan.goal,
          percent: plan.totalTasks === 0 ? 0 : Math.round((plan.completedTasks / plan.totalTasks) * 100),
        }))
        .sort((a, b) => (a.status === "active" ? -1 : 1) - (b.status === "active" ? -1 : 1)),
    };
  });
}
