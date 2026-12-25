import { notFound } from "next/navigation";
import { and, eq, lte } from "drizzle-orm";
import { db } from "@/db";
import { assignments, submissions } from "@/db/schema";
import { Workspace } from "@/components/map/Workspace";
import { requireRole } from "@/lib/auth";
import { REGIONS, THEMES, type WorkStatus } from "@/lib/constants";
import { today } from "@/lib/dates";
import { emptyData } from "@/lib/map-types";
import { toWorkInfo } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Работа с картой" };

export default async function WorkPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("student");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || !user.classId) notFound();

  const [a] = await db
    .select()
    .from(assignments)
    .where(and(eq(assignments.id, id), eq(assignments.classId, user.classId), lte(assignments.assignedDate, today())));
  if (!a) notFound();
  const [s] = await db
    .select()
    .from(submissions)
    .where(and(eq(submissions.assignmentId, id), eq(submissions.studentId, user.id)));

  const status = (s ? s.status : "new") as WorkStatus;
  return (
    <Workspace
      key={a.id}
      work={await toWorkInfo(a)}
      initial={s?.data ?? emptyData()}
      editable={status === "new" || status === "draft" || status === "returned"}
      status={status}
      grade={s?.grade}
      comment={s?.comment}
      backHref="/student"
      subtitle={`${REGIONS[a.mapRegion]} · ${THEMES[a.mapTheme].name.toLowerCase()}`}
    />
  );
}
