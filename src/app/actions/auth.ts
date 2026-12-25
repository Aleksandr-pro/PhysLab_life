"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, destroySession, homeFor, requireUser } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { ensureAdmin } from "@/lib/seed";

export type FormState = { error?: string; ok?: string } | null;

const attempts = new Map<string, { n: number; until: number }>();

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("login") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!name || !password) return { error: "Введите логин и пароль" };

  const a = attempts.get(name);
  if (a && a.n >= 8 && a.until > Date.now()) return { error: "Слишком много попыток. Подождите несколько минут." };

  await ensureAdmin();
  const [user] = await db.select().from(users).where(eq(users.login, name));
  if (!user || !verifyPassword(password, user.passwordHash)) {
    attempts.set(name, { n: (a && a.until > Date.now() ? a.n : 0) + 1, until: Date.now() + 5 * 60_000 });
    return { error: "Неверный логин или пароль" };
  }
  attempts.delete(name);
  await createSession(user.id);
  redirect(homeFor(user.role));
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser();
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  if (next.length < 6) return { error: "Новый пароль — не короче 6 символов" };
  const [user] = await db.select().from(users).where(eq(users.id, me.id));
  if (!verifyPassword(current, user.passwordHash)) return { error: "Текущий пароль указан неверно" };
  await db.update(users).set({ passwordHash: hashPassword(next) }).where(eq(users.id, me.id));
  return { ok: "Пароль изменён" };
}
