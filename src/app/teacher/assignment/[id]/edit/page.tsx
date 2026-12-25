import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { assignments } from "@/db/schema";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { teacherClassList } from "@/lib/queries";
import { AssignmentForm } from "../../../AssignmentForm";
import { missingReliefNames } from "@/lib/maps";

export const dynamic = "force-dynamic";
export const metadata = { title: "Изменить задание" };

export default async function EditAssignment({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("teacher");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [a] = await db.select().from(assignments).where(and(eq(assignments.id, id), eq(assignments.teacherId, user.id)));
  if (!a) notFound();

  return (
    <AppShell user={user}>
      <PageHeader title="Изменить задание" />
      <AssignmentForm classes={await teacherClassList(user.id)} cancelHref={`/teacher/assignment/${a.id}`} reliefMissing={await missingReliefNames()} initial={{ ...a, tasks: a.tasks.join("\n") }} />
    </AppShell>
  );
}
