import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { Pencil } from "lucide-react";
import { db } from "@/db";
import { assignments, classes, submissions } from "@/db/schema";
import { deleteAssignment } from "@/app/actions/teacher";
import { AppShell } from "@/components/AppShell";
import { ConfirmForm } from "@/components/ConfirmForm";
import { Empty, PageHeader, Status } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { className, REGIONS, THEMES, WORK_TYPES } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/dates";
import { classStudents, isLate } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Работы учеников" };

export default async function AssignmentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("teacher");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [row] = await db
    .select({ a: assignments, c: classes })
    .from(assignments)
    .innerJoin(classes, eq(classes.id, assignments.classId))
    .where(and(eq(assignments.id, id), eq(assignments.teacherId, user.id)));
  if (!row) notFound();
  const { a, c } = row;
  const students = await classStudents(a.classId);
  const works = await db.select().from(submissions).where(eq(submissions.assignmentId, id));
  const byStudent = new Map(works.map((w) => [w.studentId, w]));
  const sent = students.filter((s) => ["submitted", "graded"].includes(byStudent.get(s.id)?.status ?? "")).length;

  return (
    <AppShell user={user}>
      <Link href={`/teacher?date=${a.assignedDate}`} className="mb-3 inline-block text-sm text-muted hover:text-ink">
        ← Задания за {formatDate(a.assignedDate)}
      </Link>
      <PageHeader title={a.title} sub={`${className(c)} · ${WORK_TYPES[a.workType]} · ${REGIONS[a.mapRegion]}, ${THEMES[a.mapTheme].name.toLowerCase()} · ${formatDate(a.assignedDate)} — ${formatDate(a.dueDate)}`}>
        <Link href={`/teacher/assignment/${a.id}/edit`} className="btn">
          <Pencil size={15} /> Изменить
        </Link>
        <ConfirmForm action={deleteAssignment} id={a.id} message="Удалить задание вместе с работами и оценками учеников?" label="Удалить" />
      </PageHeader>

      {(a.instructions || a.tasks.length > 0) && (
        <details className="panel mb-5 p-3.5 text-sm">
          <summary className="font-medium">Текст задания</summary>
          <p className="mt-2 whitespace-pre-wrap">{a.instructions}</p>
          <ol className="mt-2 list-decimal pl-5">
            {a.tasks.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ol>
        </details>
      )}

      <h2 className="mb-2 text-sm font-semibold">
        Ученики <span className="font-normal text-muted">— сдали {sent} из {students.length}</span>
      </h2>
      {!students.length ? (
        <Empty>В этом классе пока нет учеников.</Empty>
      ) : (
        <div className="panel">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ученик</th>
                <th>Статус</th>
                <th className="hidden sm:table-cell">Отправлено</th>
                <th className="!text-right">Оценка</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const w = byStudent.get(s.id);
                return (
                  <tr key={s.id}>
                    <td>
                      {w ? (
                        <Link href={`/teacher/assignment/${a.id}/${s.id}`} className="font-medium underline decoration-line-strong underline-offset-4 hover:decoration-current">
                          {s.fullName}
                        </Link>
                      ) : (
                        s.fullName
                      )}
                    </td>
                    <td>
                      <Status status={w?.status ?? "new"} />
                    </td>
                    <td className="hidden text-muted sm:table-cell">
                      {w?.submittedAt ? formatDateTime(w.submittedAt) : "—"}
                      {isLate(w?.submittedAt, a.dueDate) && <span className="text-danger"> · с опозданием</span>}
                    </td>
                    <td className="!text-right text-base font-semibold tabular-nums">{w?.grade ?? <span className="font-normal text-muted">—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
