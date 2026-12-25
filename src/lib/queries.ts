import "server-only";
import { and, asc, desc, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { assignments, classes, submissions, teacherClasses, users } from "@/db/schema";
import type { WorkStatus } from "./constants";
import { formatDate, today, toISODate } from "./dates";
import type { WorkInfo } from "@/components/map/Workspace";
import { reliefReady } from "./maps";

export async function studentWorks(studentId: number, classId: number | null) {
  if (!classId) return [];
  const rows = await db
    .select({ a: assignments, s: submissions, teacher: users.fullName })
    .from(assignments)
    .innerJoin(users, eq(users.id, assignments.teacherId))
    .leftJoin(submissions, and(eq(submissions.assignmentId, assignments.id), eq(submissions.studentId, studentId)))
    .where(and(eq(assignments.classId, classId), lte(assignments.assignedDate, today())))
    .orderBy(desc(assignments.assignedDate), desc(assignments.id));
  return rows.map((r) => ({ ...r, status: (r.s?.status ?? "new") as WorkStatus }));
}

export const teacherClassList = (teacherId: number) =>
  db
    .select({ id: classes.id, grade: classes.grade, letter: classes.letter })
    .from(teacherClasses)
    .innerJoin(classes, eq(classes.id, teacherClasses.classId))
    .where(eq(teacherClasses.teacherId, teacherId))
    .orderBy(asc(classes.grade), asc(classes.letter));

export const classStudents = async (classId: number) => {
  const list = await db
    .select({ id: users.id, fullName: users.fullName, login: users.login })
    .from(users)
    .where(and(eq(users.classId, classId), eq(users.role, "student")));
  return list.sort((a, b) => a.fullName.localeCompare(b.fullName, "ru"));
};

export const toWorkInfo = async (a: typeof assignments.$inferSelect): Promise<WorkInfo> => ({
  id: a.id,
  title: a.title,
  workType: a.workType,
  mapRegion: a.mapRegion,
  mapTheme: a.mapTheme,
  relief: await reliefReady(a.mapRegion),
  showLabels: a.showLabels,
  instructions: a.instructions,
  tasks: a.tasks,
  due: formatDate(a.dueDate),
});

export const isLate = (submittedAt: Date | null | undefined, due: string) => !!submittedAt && toISODate(submittedAt) > due;
