import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { classes, users } from "@/db/schema";
import { AppShell } from "@/components/AppShell";
import { PageHeader, Segments } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { className } from "@/lib/constants";
import { AddUsers, UserTable } from "./UsersClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Пользователи" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ role?: string; class?: string }> }) {
  const me = await requireRole("admin");
  const params = await searchParams;
  const role = (["student", "teacher", "admin"] as const).find((r) => r === params.role) ?? "student";
  const allClasses = await db.select().from(classes).orderBy(asc(classes.grade), asc(classes.letter));
  const classId = role === "student" ? allClasses.find((c) => c.id === Number(params.class))?.id : undefined;

  const list = (
    await db
      .select({ id: users.id, fullName: users.fullName, login: users.login, classId: users.classId })
      .from(users)
      .where(eq(users.role, role))
  )
    .filter((u) => !classId || u.classId === classId)
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "ru"));
  const options = allClasses.map((c) => ({ id: c.id, name: className(c) }));

  return (
    <AppShell user={me}>
      <PageHeader title="Пользователи">
        <AddUsers key={role} role={role} classes={options} classId={classId} />
      </PageHeader>
      <div className="mb-3 flex flex-col items-start gap-2">
        <Segments
          items={[
            { href: "/admin/users?role=student", label: "Ученики", active: role === "student" },
            { href: "/admin/users?role=teacher", label: "Учителя", active: role === "teacher" },
            { href: "/admin/users?role=admin", label: "Администраторы", active: role === "admin" },
          ]}
        />
        {role === "student" && options.length > 0 && (
          <Segments
            items={[
              { href: "/admin/users?role=student", label: "Все", active: !classId },
              ...options.map((c) => ({ href: `/admin/users?role=student&class=${c.id}`, label: c.name, active: c.id === classId })),
            ]}
          />
        )}
      </div>
      <UserTable users={list} role={role} classes={options} meId={me.id} />
    </AppShell>
  );
}
