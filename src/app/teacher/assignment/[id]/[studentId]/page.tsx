import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { db } from "@/db";
import { assignments, submissions } from "@/db/schema";
import { Workspace } from "@/components/map/Workspace";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { classStudents, isLate, toWorkInfo } from "@/lib/queries";
import { ReviewForm } from "./ReviewForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Проверка работы" };

export default async function ReviewPage({ params }: { params: Promise<{ id: string; studentId: string }> }) {
  const user = await requireRole("teacher");
  const p = await params;
  const id = Number(p.id);
  const studentId = Number(p.studentId);
  if (!Number.isInteger(id) || !Number.isInteger(studentId)) notFound();
  const [a] = await db.select().from(assignments).where(and(eq(assignments.id, id), eq(assignments.teacherId, user.id)));
  if (!a) notFound();

  const works = await db.select().from(submissions).where(eq(submissions.assignmentId, id));
  const current = works.find((w) => w.studentId === studentId);
  if (!current) notFound();
  const students = await classStudents(a.classId);
  const student = students.find((s) => s.id === studentId);
  // Листаем только тех, у кого есть работа
  const withWork = students.filter((s) => works.some((w) => w.studentId === s.id));
  const index = withWork.findIndex((s) => s.id === studentId);
  const prev = index > 0 ? withWork[index - 1] : null;
  const next = index >= 0 ? (withWork[index + 1] ?? null) : null;

  const arrow = (target: { id: number; fullName: string } | null, label: string, icon: React.ReactNode) =>
    target ? (
      <Link href={`/teacher/assignment/${id}/${target.id}`} className="btn btn-icon max-sm:!w-8" aria-label={label} title={target.fullName}>
        {icon}
      </Link>
    ) : (
      <span className="btn btn-icon opacity-30 max-sm:!w-8">{icon}</span>
    );

  return (
    <Workspace
      key={current.id}
      work={await toWorkInfo(a)}
      initial={current.data}
      editable={false}
      status={current.status}
      grade={current.grade}
      comment={current.comment}
      backHref={`/teacher/assignment/${id}`}
      subtitle={student?.fullName ?? "Ученик"}
      headerExtra={
        <div className="flex gap-1">
          {arrow(prev, "Предыдущий ученик", <ChevronLeft size={17} />)}
          {arrow(next, "Следующий ученик", <ChevronRight size={17} />)}
        </div>
      }
      reviewPanel={
        <ReviewForm
          submissionId={current.id}
          status={current.status}
          grade={current.grade}
          comment={current.comment}
          sent={current.submittedAt ? formatDateTime(current.submittedAt) : null}
          late={isLate(current.submittedAt, a.dueDate)}
        />
      }
    />
  );
}
