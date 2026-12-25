import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { addDays, isISODate, today } from "@/lib/dates";
import { teacherClassList } from "@/lib/queries";
import { AssignmentForm } from "../AssignmentForm";
import { missingReliefNames } from "@/lib/maps";

export const dynamic = "force-dynamic";
export const metadata = { title: "Новое задание" };

export default async function NewAssignment({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const user = await requireRole("teacher");
  const classes = await teacherClassList(user.id);
  if (!classes.length) redirect("/teacher");
  const { date: raw } = await searchParams;
  const date = isISODate(raw) ? raw : today();

  return (
    <AppShell user={user}>
      <PageHeader title="Новое задание" sub="Ученики увидят его в своём аккаунте начиная с даты выдачи" />
      <AssignmentForm
        classes={classes}
        cancelHref="/teacher"
        reliefMissing={await missingReliefNames()}
        initial={{ title: "", workType: "homework", mapRegion: "kz", mapTheme: "physical", showLabels: false, instructions: "", tasks: "", assignedDate: date, dueDate: addDays(date, 7) }}
      />
    </AppShell>
  );
}
