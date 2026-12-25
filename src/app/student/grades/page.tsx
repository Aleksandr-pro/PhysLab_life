import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Empty, PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { WORK_TYPES } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { studentWorks } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Оценки" };

export default async function Grades() {
  const user = await requireRole("student");
  const graded = (await studentWorks(user.id, user.classId)).filter((w) => w.status === "graded");
  const avg = graded.length ? graded.reduce((sum, w) => sum + (w.s?.grade ?? 0), 0) / graded.length : null;

  return (
    <AppShell user={user}>
      <PageHeader title="Оценки" sub={avg ? `Средний балл: ${avg.toFixed(1)} из 10 · работ: ${graded.length}` : "Оценки появятся после проверки работ"} />
      {!graded.length ? (
        <Empty>Пока нет оценённых работ.</Empty>
      ) : (
        <div className="panel">
          <table className="data-table">
            <thead>
              <tr>
                <th>Работа</th>
                <th className="hidden md:table-cell">Комментарий учителя</th>
                <th className="!text-right">Оценка</th>
              </tr>
            </thead>
            <tbody>
              {graded.map(({ a, s }) => (
                <tr key={a.id}>
                  <td>
                    <Link href={`/student/work/${a.id}`} className="font-medium hover:underline">
                      {a.title}
                    </Link>
                    <p className="text-xs text-muted">
                      {WORK_TYPES[a.workType]} · {formatDate(a.assignedDate)}
                    </p>
                    {s?.comment && <p className="mt-1 text-[13px] md:hidden">{s.comment}</p>}
                  </td>
                  <td className="hidden max-w-sm text-muted md:table-cell">{s?.comment || "—"}</td>
                  <td className="!text-right text-lg font-semibold tabular-nums">{s?.grade}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
