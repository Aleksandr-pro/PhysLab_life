import Link from "next/link";
import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { classes, teacherClasses, users } from "@/db/schema";
import { deleteClass } from "@/app/actions/admin";
import { AppShell } from "@/components/AppShell";
import { ConfirmForm } from "@/components/ConfirmForm";
import { Empty, PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { className } from "@/lib/constants";
import { NewClass, TeacherPicker } from "./ClassForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Классы" };

export default async function AdminClasses() {
  const me = await requireRole("admin");
  const list = await db.select().from(classes).orderBy(asc(classes.grade), asc(classes.letter));
  const teachers = (await db.select({ id: users.id, fullName: users.fullName }).from(users).where(eq(users.role, "teacher"))).sort((a, b) =>
    a.fullName.localeCompare(b.fullName, "ru"),
  );
  const links = await db.select().from(teacherClasses);
  const sizes = await db.select({ classId: users.classId, n: count() }).from(users).where(eq(users.role, "student")).groupBy(users.classId);

  return (
    <AppShell user={me}>
      <PageHeader title="Классы" sub="Параллели 7–11, буквы А, Б, В" />
      <NewClass />
      {!list.length ? (
        <Empty>Классов пока нет.</Empty>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => {
            const selected = links.filter((l) => l.classId === c.id).map((l) => l.teacherId);
            return (
              <section key={c.id} className="panel p-4">
                <div className="mb-3 flex items-start justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">{className(c)}</h2>
                    <Link href={`/admin/users?role=student&class=${c.id}`} className="text-[13px] text-muted underline underline-offset-4">
                      Учеников: {sizes.find((s) => s.classId === c.id)?.n ?? 0}
                    </Link>
                  </div>
                  <ConfirmForm small action={deleteClass} id={c.id} label="Удалить класс" message={`Удалить класс ${className(c)}? Его задания и работы будут удалены, ученики останутся без класса.`} />
                </div>
                <TeacherPicker key={selected.join()} classId={c.id} teachers={teachers} selected={selected} />
              </section>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
