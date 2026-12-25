import Link from "next/link";
import { count } from "drizzle-orm";
import { db } from "@/db";
import { assignments, classes, submissions, users } from "@/db/schema";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Администрирование" };

export default async function AdminHome() {
  const user = await requireRole("admin");
  const byRole = await db.select({ role: users.role, n: count() }).from(users).groupBy(users.role);
  const [c] = await db.select({ n: count() }).from(classes);
  const [a] = await db.select({ n: count() }).from(assignments);
  const [s] = await db.select({ n: count() }).from(submissions);
  const role = (r: string) => byRole.find((x) => x.role === r)?.n ?? 0;

  const stats = [
    { label: "Ученики", value: role("student"), href: "/admin/users?role=student" },
    { label: "Учителя", value: role("teacher"), href: "/admin/users?role=teacher" },
    { label: "Классы", value: c.n, href: "/admin/classes" },
    { label: "Задания", value: a.n },
    { label: "Работы учеников", value: s.n },
  ];

  return (
    <AppShell user={user}>
      <PageHeader title="Обзор" sub="Управление школой" />
      <div className="panel mb-6 grid grid-cols-2 gap-px overflow-hidden bg-line sm:grid-cols-5">
        {stats.map((x) => {
          const body = (
            <>
              <p className="text-3xl font-semibold tabular-nums">{x.value}</p>
              <p className="text-[13px] text-muted">{x.label}</p>
            </>
          );
          return x.href ? (
            <Link key={x.label} href={x.href} className="bg-surface p-4 hover:bg-sunken">
              {body}
            </Link>
          ) : (
            <div key={x.label} className="bg-surface p-4 last:col-span-2 sm:last:col-span-1">
              {body}
            </div>
          );
        })}
      </div>
      <h2 className="mb-2 text-sm font-semibold">Как подготовить платформу</h2>
      <ol className="panel divide-y divide-line text-sm">
        {[
          ["/admin/classes", "1. Создайте классы", "7–11, буквы А, Б, В"],
          ["/admin/users?role=teacher", "2. Добавьте учителей", "Логин и пароль создаются автоматически"],
          ["/admin/classes", "3. Назначьте учителей в классы", "Учитель видит только свои классы"],
          ["/admin/users?role=student", "4. Добавьте учеников списком", "Вставьте ФИО — по одному в строке"],
        ].map(([href, title, sub]) => (
          <li key={title}>
            <Link href={href} className="flex flex-wrap justify-between gap-2 p-3.5 hover:bg-sunken">
              <span className="font-medium">{title}</span>
              <span className="text-muted">{sub}</span>
            </Link>
          </li>
        ))}
      </ol>
    </AppShell>
  );
}
