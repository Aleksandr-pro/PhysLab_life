import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { sessions, users } from "@/db/schema";

const COOKIE = "gp_session";
const DAYS = 14;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export type Role = "admin" | "teacher" | "student";

async function cookieOptions() {
  const h = await headers();
  const https = h.get("x-forwarded-proto")?.split(",")[0] === "https";
  // За HTTPS cookie работает и во встроенном окне предпросмотра
  return https
    ? { httpOnly: true, path: "/", secure: true, sameSite: "none" as const, partitioned: true }
    : { httpOnly: true, path: "/", secure: false, sameSite: "lax" as const };
}

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + DAYS * 86400_000);
  await db.insert(sessions).values({ id: digest(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, { ...(await cookieOptions()), expires: expiresAt });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, digest(token)));
  store.set(COOKIE, "", { ...(await cookieOptions()), maxAge: 0 });
}

export const getUser = cache(async () => {
  await ensureSchema();
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ id: users.id, login: users.login, role: users.role, fullName: users.fullName, classId: users.classId })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, digest(token)), gt(sessions.expiresAt, new Date())));
  return row ?? null;
});

export const homeFor = (role: Role) => `/${role}`;

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireRole(role: Role) {
  const user = await requireUser();
  if (user.role !== role) redirect(homeFor(user.role));
  return user;
}
