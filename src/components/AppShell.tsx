import Link from "next/link";
import type { ReactNode } from "react";
import { LogOut, UserRound } from "lucide-react";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { assignments, submissions } from "@/db/schema";
import { logout } from "@/app/actions/auth";
import type { Role } from "@/lib/auth";
import { Logo } from "./Logo";
import { Nav } from "./Nav";
import { ThemeToggle } from "./ThemeToggle";

export async function AppShell({ user, children }: { user: { id: number; role: Role; fullName: string }; children: ReactNode }) {
  let pending = 0;
  if (user.role === "teacher") {
    const [row] = await db
      .select({ n: count() })
      .from(submissions)
      .innerJoin(assignments, eq(assignments.id, submissions.assignmentId))
      .where(and(eq(assignments.teacherId, user.id), eq(submissions.status, "submitted")));
    pending = row.n;
  }
  const short = user.fullName.split(" ").slice(0, 2).join(" ");

  return (
    <div className="min-h-dvh pb-20 md:pb-10">
      <header className="sticky top-0 z-20 border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-8 px-4">
          <Link href={`/${user.role}`}>
            <Logo />
          </Link>
          <Nav role={user.role} pending={pending} />
          <div className="ml-auto flex items-center gap-2">
            <Link href="/account" className="btn btn-icon sm:w-auto sm:px-3" title="Профиль">
              <UserRound size={17} />
              <span className="hidden max-w-44 truncate sm:inline">{short}</span>
            </Link>
            <ThemeToggle />
            <form action={logout}>
              <button className="btn btn-icon" aria-label="Выйти" title="Выйти">
                <LogOut size={17} />
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      <Nav role={user.role} mobile pending={pending} />
    </div>
  );
}
