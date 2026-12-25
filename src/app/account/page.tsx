import { eq } from "drizzle-orm";
import { db } from "@/db";
import { classes } from "@/db/schema";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { className, ROLES } from "@/lib/constants";
import { teacherClassList } from "@/lib/queries";
import { PasswordForm } from "./PasswordForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Профиль" };

export default async function Account() {
  const user = await requireUser();
  let classNames = "";
  if (user.role === "teacher") classNames = (await teacherClassList(user.id)).map(className).join(", ");
  if (user.role === "student" && user.classId) {
    const [c] = await db.select().from(classes).where(eq(classes.id, user.classId));
    if (c) classNames = className(c);
  }
  const rows = [
    ["ФИО", user.fullName],
    ["Роль", ROLES[user.role]],
    ["Логин", user.login],
    ...(user.role === "admin" ? [] : [[user.role === "teacher" ? "Классы" : "Класс", classNames || "не назначен"]]),
  ];

  return (
    <AppShell user={user}>
      <PageHeader title="Профиль" />
      <div className="grid gap-4 md:grid-cols-2">
        <dl className="panel self-start divide-y divide-line text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[6rem_1fr] gap-3 p-3.5">
              <dt className="text-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <section className="panel p-4">
          <h2 className="mb-3 font-semibold">Смена пароля</h2>
          <PasswordForm />
        </section>
      </div>
    </AppShell>
  );
}
