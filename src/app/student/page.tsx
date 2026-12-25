import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { classes } from "@/db/schema";
import { AppShell } from "@/components/AppShell";
import { MapPreview } from "@/components/map/MapPreview";
import { DateNav, Empty, PageHeader, Status } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { className, REGIONS, THEMES, WORK_TYPES } from "@/lib/constants";
import { formatDate, isISODate, today } from "@/lib/dates";
import { studentWorks } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Задания" };

type Work = Awaited<ReturnType<typeof studentWorks>>[number];

function List({ items }: { items: Work[] }) {
  return (
    <ul className="panel divide-y divide-line">
      {items.map(({ a, s, status, teacher }) => {
        const todo = status === "new" || status === "draft" || status === "returned";
        const overdue = todo && a.dueDate < today();
        return (
          <li key={a.id}>
            <Link href={`/student/work/${a.id}`} className="flex gap-4 p-3 hover:bg-sunken sm:items-center">
              <div className="hidden h-16 w-28 shrink-0 overflow-hidden border border-line bg-sunken sm:block">
                <MapPreview region={a.mapRegion} className="size-full" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-snug">{a.title}</p>
                <p className="mt-0.5 text-[13px] text-muted">
                  {WORK_TYPES[a.workType]} · {REGIONS[a.mapRegion]}, {THEMES[a.mapTheme].name.toLowerCase()}
                </p>
                <p className="mt-0.5 text-[13px] text-muted">
                  Выдано {formatDate(a.assignedDate)} · <span className={overdue ? "text-danger" : ""}>сдать до {formatDate(a.dueDate)}</span>
                  <span className="hidden md:inline"> · {teacher}</span>
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end justify-center gap-1">
                <Status status={status} />
                {status === "graded" && (
                  <span className="text-xl font-semibold tabular-nums">
                    {s?.grade}
                    <span className="text-xs font-normal text-muted">/10</span>
                  </span>
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default async function StudentHome({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const user = await requireRole("student");
  const { date: raw } = await searchParams;
  const date = isISODate(raw) ? raw : null;
  const works = await studentWorks(user.id, user.classId);
  const [cls] = user.classId ? await db.select().from(classes).where(eq(classes.id, user.classId)) : [];

  const shown = date ? works.filter((w) => w.a.assignedDate === date) : works;
  const todo = shown.filter((w) => w.status !== "submitted" && w.status !== "graded");
  const done = shown.filter((w) => w.status === "submitted" || w.status === "graded");

  return (
    <AppShell user={user}>
      <PageHeader title={`Здравствуйте, ${user.fullName.split(" ")[1] ?? user.fullName}`} sub={cls ? `${className(cls)} класс · География` : "Класс не назначен — обратитесь к администратору"} />
      <div className="mb-5">
        <DateNav base="/student" date={date} />
      </div>
      {!shown.length && <Empty>{date ? "На эту дату заданий нет." : "Заданий пока нет."}</Empty>}
      {todo.length > 0 && (
        <section className="mb-7">
          <h2 className="mb-2 text-sm font-semibold">
            Нужно выполнить <span className="font-normal text-muted">{todo.length}</span>
          </h2>
          <List items={todo} />
        </section>
      )}
      {done.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold">
            Отправленные <span className="font-normal text-muted">{done.length}</span>
          </h2>
          <List items={done} />
        </section>
      )}
    </AppShell>
  );
}
