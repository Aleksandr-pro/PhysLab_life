import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { assignments, classes, submissions, users } from "@/db/schema";
import { AppShell } from "@/components/AppShell";
import { Empty, PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { className } from "@/lib/constants";
import { formatDateTime } from "@/lib/dates";
import { isLate } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Проверка" };

export default async function CheckPage() {
  const user = await requireRole("teacher");
  const rows = await db
    .select({ s: submissions, a: assignments, c: classes, student: users.fullName })
    .from(submissions)
    .innerJoin(assignments, eq(assignments.id, submissions.assignmentId))
    .innerJoin(classes, eq(classes.id, assignments.classId))
    .innerJoin(users, eq(users.id, submissions.studentId))
    .where(and(eq(assignments.teacherId, user.id), eq(submissions.status, "submitted")))
    .orderBy(asc(submissions.submittedAt));

  return (
    <AppShell user={user}>
      <PageHeader title="Проверка" sub={rows.length ? `Ждут оценки: ${rows.length}. Сначала самые ранние.` : undefined} />
      {!rows.length ? (
        <Empty>Все отправленные работы проверены.</Empty>
      ) : (
        <ul className="panel divide-y divide-line">
          {rows.map(({ s, a, c, student }) => (
            <li key={s.id}>
              <Link href={`/teacher/assignment/${a.id}/${s.studentId}`} className="flex flex-wrap items-center justify-between gap-2 p-3.5 hover:bg-sunken">
                <div>
                  <p className="font-medium">
                    {student} <span className="font-normal text-muted">· {className(c)}</span>
                  </p>
                  <p className="text-[13px] text-muted">{a.title}</p>
                </div>
                <p className="text-[13px] text-muted">
                  {s.submittedAt && formatDateTime(s.submittedAt)}
                  {isLate(s.submittedAt, a.dueDate) && <span className="text-danger"> · с опозданием</span>}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
