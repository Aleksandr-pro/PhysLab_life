import Link from "next/link";
import { Plus } from "lucide-react";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { assignments, submissions, users } from "@/db/schema";
import { AppShell } from "@/components/AppShell";
import { DateNav, Empty, PageHeader, Segments } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { className, REGIONS, THEMES, WORK_TYPES } from "@/lib/constants";
import { formatDate, isISODate, today } from "@/lib/dates";
import { teacherClassList } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Задания" };

export default async function TeacherHome({ searchParams }: { searchParams: Promise<{ date?: string; class?: string }> }) {
  const user = await requireRole("teacher");
  const params = await searchParams;
  const date = isISODate(params.date) ? params.date : null;
  const classes = await teacherClassList(user.id);
  const classId = classes.find((c) => c.id === Number(params.class))?.id;

  const works = await db
    .select()
    .from(assignments)
    .where(
      and(
        eq(assignments.teacherId, user.id),
        inArray(assignments.classId, classes.map((c) => c.id)),
        classId ? eq(assignments.classId, classId) : undefined,
        date ? eq(assignments.assignedDate, date) : undefined,
      ),
    )
    .orderBy(desc(assignments.assignedDate), desc(assignments.id));

  const stats = works.length
    ? await db
        .select({ id: submissions.assignmentId, status: submissions.status, n: count() })
        .from(submissions)
        .where(inArray(submissions.assignmentId, works.map((w) => w.id)))
        .groupBy(submissions.assignmentId, submissions.status)
    : [];
  const sizes = await db.select({ classId: users.classId, n: count() }).from(users).where(eq(users.role, "student")).groupBy(users.classId);

  const query = (c?: number) => {
    const q = new URLSearchParams({ ...(date ? { date } : {}), ...(c ? { class: String(c) } : {}) }).toString();
    return q ? `/teacher?${q}` : "/teacher";
  };

  return (
    <AppShell user={user}>
      <PageHeader title="Задания" sub="География">
        {classes.length > 0 && (
          <Link href={`/teacher/new${date && date >= today() ? `?date=${date}` : ""}`} className="btn btn-primary">
            <Plus size={16} /> Новое задание
          </Link>
        )}
      </PageHeader>

      {!classes.length ? (
        <Empty>Вам пока не назначены классы. Это делает администратор в разделе «Классы».</Empty>
      ) : (
        <>
          <div className="mb-3">
            <DateNav base="/teacher" date={date} />
          </div>
          <div className="mb-4 flex">
            <Segments
              items={[
                { href: query(), label: "Все классы", active: !classId },
                ...classes.map((c) => ({ href: query(c.id), label: className(c), active: classId === c.id })),
              ]}
            />
          </div>
          {!works.length ? (
            <Empty>{date ? "На эту дату заданий не назначено." : "Заданий пока нет. Создайте первое."}</Empty>
          ) : (
            <ul className="panel divide-y divide-line">
              {works.map((a) => {
                const n = (s: string) => stats.find((x) => x.id === a.id && x.status === s)?.n ?? 0;
                const total = sizes.find((x) => x.classId === a.classId)?.n ?? 0;
                const sent = n("submitted") + n("graded");
                const cls = classes.find((c) => c.id === a.classId)!;
                return (
                  <li key={a.id}>
                    <Link href={`/teacher/assignment/${a.id}`} className="grid gap-x-4 gap-y-2 p-3.5 hover:bg-sunken sm:grid-cols-[4.5rem_1fr_auto] sm:items-center">
                      <span className="text-sm font-semibold">{className(cls)}</span>
                      <div className="min-w-0">
                        <p className="font-medium leading-snug">{a.title}</p>
                        <p className="text-[13px] text-muted">
                          {WORK_TYPES[a.workType]} · {REGIONS[a.mapRegion]}, {THEMES[a.mapTheme].name.toLowerCase()} · {formatDate(a.assignedDate)} — {formatDate(a.dueDate)}
                          {a.assignedDate > today() && <span className="text-warn"> · ещё не выдано</span>}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 text-[13px] sm:justify-end">
                        {n("submitted") > 0 && <span className="text-warn">Проверить: {n("submitted")}</span>}
                        <span className="tabular-nums text-muted">
                          Сдали {sent} из {total}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </AppShell>
  );
}
