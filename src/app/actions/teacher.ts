"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { assignments, submissions, teacherClasses } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { REGIONS, THEMES, WORK_TYPES } from "@/lib/constants";
import { isISODate } from "@/lib/dates";
import type { FormState } from "./auth";

export async function saveAssignment(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireRole("teacher");
  const get = (k: string) => String(form.get(k) ?? "").trim();

  const id = Number(get("id")) || null;
  const classId = Number(get("classId"));
  const title = get("title").slice(0, 160);
  const workType = get("workType") as keyof typeof WORK_TYPES;
  const mapRegion = get("mapRegion") as keyof typeof REGIONS;
  const mapTheme = get("mapTheme") as keyof typeof THEMES;
  const assignedDate = get("assignedDate");
  const dueDate = get("dueDate");

  if (!title) return { error: "Укажите тему работы" };
  if (!(workType in WORK_TYPES) || !(mapRegion in REGIONS) || !(mapTheme in THEMES)) return { error: "Проверьте параметры работы" };
  if (!isISODate(assignedDate) || !isISODate(dueDate)) return { error: "Укажите даты" };
  if (dueDate < assignedDate) return { error: "Срок сдачи раньше даты выдачи" };

  const [own] = await db
    .select()
    .from(teacherClasses)
    .where(and(eq(teacherClasses.teacherId, me.id), eq(teacherClasses.classId, classId)));
  if (!own) return { error: "Выберите класс" };

  const values = {
    classId,
    title,
    workType,
    mapRegion,
    mapTheme,
    assignedDate,
    dueDate,
    showLabels: form.get("showLabels") === "on",
    instructions: get("instructions").slice(0, 3000),
    tasks: get("tasks")
      .split("\n")
      .map((s) => s.trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 30),
  };

  let target = id;
  if (id) {
    const [current] = await db.select().from(assignments).where(and(eq(assignments.id, id), eq(assignments.teacherId, me.id)));
    if (!current) return { error: "Работа не найдена" };
    const hasWork = await db.select({ id: submissions.id }).from(submissions).where(eq(submissions.assignmentId, id)).limit(1);
    if (hasWork.length && (current.classId !== classId || current.mapRegion !== mapRegion)) {
      return { error: "Ученики уже начали работу: класс и карту менять нельзя" };
    }
    await db.update(assignments).set(values).where(eq(assignments.id, id));
  } else {
    const [row] = await db
      .insert(assignments)
      .values({ ...values, teacherId: me.id })
      .returning({ id: assignments.id });
    target = row.id;
  }
  revalidatePath("/teacher", "layout");
  redirect(`/teacher/assignment/${target}`);
}

export async function deleteAssignment(form: FormData) {
  const me = await requireRole("teacher");
  await db.delete(assignments).where(and(eq(assignments.id, Number(form.get("id"))), eq(assignments.teacherId, me.id)));
  revalidatePath("/teacher", "layout");
  redirect("/teacher");
}

export async function reviewSubmission(input: {
  submissionId: number;
  action: "grade" | "return";
  grade: number | null;
  comment: string;
}): Promise<{ error?: string }> {
  const me = await requireRole("teacher");
  const comment = String(input.comment ?? "").slice(0, 2000);
  if (input.action === "grade" && !(Number.isInteger(input.grade) && input.grade! >= 1 && input.grade! <= 10)) {
    return { error: "Выберите оценку от 1 до 10" };
  }
  if (input.action === "return" && !comment.trim()) return { error: "Напишите, что нужно доработать" };

  const mine = db.select({ id: assignments.id }).from(assignments).where(eq(assignments.teacherId, me.id));
  const updated = await db
    .update(submissions)
    .set(
      input.action === "grade"
        ? { status: "graded", grade: input.grade, comment, gradedAt: new Date() }
        : { status: "returned", grade: null, comment, gradedAt: null },
    )
    .where(
      and(
        eq(submissions.id, Number(input.submissionId)),
        inArray(submissions.assignmentId, mine),
        inArray(submissions.status, ["submitted", "graded"]),
      ),
    )
    .returning({ id: submissions.id });
  if (!updated.length) return { error: "Работа недоступна для проверки" };
  revalidatePath("/teacher", "layout");
  return {};
}
