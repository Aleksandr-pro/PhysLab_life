"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { assignments, submissions } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { today } from "@/lib/dates";
import { sanitizeData, type SubmissionData } from "@/lib/map-types";

export async function saveWork(assignmentId: number, data: SubmissionData, submit: boolean): Promise<{ error?: string }> {
  const me = await requireRole("student");
  if (!me.classId) return { error: "Вы не привязаны к классу" };

  const [work] = await db
    .select({ id: assignments.id })
    .from(assignments)
    .where(and(eq(assignments.id, Number(assignmentId)), eq(assignments.classId, me.classId), lte(assignments.assignedDate, today())));
  if (!work) return { error: "Работа недоступна" };

  const clean = sanitizeData(data);
  if (submit && clean.features.length === 0) return { error: "На карте пока ничего не отмечено" };

  await db
    .insert(submissions)
    .values({ assignmentId: work.id, studentId: me.id, data: clean })
    .onConflictDoNothing();

  const updated = await db
    .update(submissions)
    .set({
      data: clean,
      updatedAt: new Date(),
      ...(submit ? { status: "submitted" as const, submittedAt: new Date() } : {}),
    })
    .where(
      and(
        eq(submissions.assignmentId, work.id),
        eq(submissions.studentId, me.id),
        inArray(submissions.status, ["draft", "returned"]),
      ),
    )
    .returning({ id: submissions.id });

  if (!updated.length) return { error: "Работа уже отправлена и не может быть изменена" };
  // Сбрасываем клиентский кэш, чтобы при возврате «назад» не открылась старая версия черновика
  revalidatePath("/student", "layout");
  return {};
}
