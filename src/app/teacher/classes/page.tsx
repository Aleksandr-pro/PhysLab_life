import Link from "next/link";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { assignments, submissions } from "@/db/schema";
import { AppShell } from "@/components/AppShell";
import { Empty, PageHeader, Segments } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { className } from "@/lib/constants";
import { formatDate, today } from "@/lib/dates";
import { classStudents, teacherClassList } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Мои классы" };

export default async function ClassesPage({ searchParams }: { searchParams: Promise<{ class?: string }> }) {
  const user = await requireRole("teacher");
  const classes = await teacherClassList(user.id);
  const { class: raw } = await searchParams;
  const cls = classes.find((c) => c.id === Number(raw)) ?? classes[0];

  const students = cls ? await classStudents(cls.id) : [];
  const works = cls
    ? await db
        .select()
        .from(assignments)
        .where(and(eq(assignments.teacherId, user.id), eq(assignments.classId, cls.id)))
        .orderBy(asc(assignments.assignedDate), asc(assignments.id))
    : [];
  const issued = works.filter((w) => w.assignedDate <= today());
  const subs = issued.length
    ? await db
        .select({ a: submissions.assignmentId, s: submissions.studentId, status: submissions.status, grade: submissions.grade })
        .from(submissions)
        .where(inArray(submissions.assignmentId, issued.map((w) => w.id)))
    : [];

  return (
    <AppShell user={user}>
      <PageHeader title="Мои классы" sub="Список учеников и журнал оценок по картографическим работам" />
      {!cls ? (
        <Empty>Классы пока не назначены.</Empty>
      ) : (
        <>
          <div className="mb-4 flex">
            <Segments items={classes.map((c) => ({ href: `/teacher/classes?class=${c.id}`, label: className(c), active: c.id === cls.id }))} />
          </div>
          {!students.length ? (
            <Empty>В классе пока нет учеников.</Empty>
          ) : (
            <div className="panel overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="sticky left-0 bg-surface">Ученик ({students.length})</th>
                    {issued.map((w) => (
                      <th key={w.id} className="!text-center">
                        <Link href={`/teacher/assignment/${w.id}`} title={w.title} className="hover:text-ink">
                          {formatDate(w.assignedDate)}
                          <span className="block max-w-28 truncate font-normal">{w.title}</span>
                        </Link>
                      </th>
                    ))}
                    <th className="!text-right">Средний</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, i) => {
                    const mine = subs.filter((x) => x.s === s.id);
                    const grades = mine.flatMap((x) => (x.status === "graded" && x.grade ? [x.grade] : []));
                    return (
                      <tr key={s.id}>
                        <td className="sticky left-0 max-w-44 bg-surface md:max-w-none">
                          <span className="mr-2 text-xs tabular-nums text-muted">{i + 1}</span>
                          {s.fullName}
                        </td>
                        {issued.map((w) => {
                          const x = mine.find((m) => m.a === w.id);
                          return (
                            <td key={w.id} className="!text-center tabular-nums">
                              {x ? (
                                <Link href={`/teacher/assignment/${w.id}/${s.id}`} className="inline-block min-w-8 py-0.5 hover:underline">
                                  {x.status === "graded" ? <b>{x.grade}</b> : x.status === "submitted" ? <span className="text-warn">сдал</span> : <span className="text-muted">…</span>}
                                </Link>
                              ) : (
                                <span className="text-muted">—</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="!text-right font-semibold tabular-nums">{grades.length ? (grades.reduce((a, b) => a + b, 0) / grades.length).toFixed(1) : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
