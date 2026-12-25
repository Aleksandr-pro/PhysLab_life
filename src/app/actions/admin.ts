"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { classes, sessions, teacherClasses, users } from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { GRADES, LETTERS } from "@/lib/constants";
import { generatePassword, hashPassword, loginFromName } from "@/lib/password";
import type { FormState } from "./auth";

export type Credential = { fullName: string; login: string; password: string };
export type CreateState = { error?: string; created?: Credential[] } | null;

async function freeLogin(base: string) {
  for (let i = 0; ; i++) {
    const login = i === 0 ? base : `${base}${i + 1}`;
    const [hit] = await db.select({ id: users.id }).from(users).where(eq(users.login, login));
    if (!hit) return login;
  }
}

/** Создаёт одного или сразу нескольких пользователей (по одному ФИО в строке) */
export async function createUsers(_: CreateState, form: FormData): Promise<CreateState> {
  await requireRole("admin");
  const role = String(form.get("role")) as "student" | "teacher" | "admin";
  if (!["student", "teacher", "admin"].includes(role)) return { error: "Выберите роль" };
  const names = String(form.get("names") ?? "")
    .split("\n")
    .map((s) => s.trim().replace(/\s+/g, " ").slice(0, 120))
    .filter(Boolean);
  if (!names.length) return { error: "Введите ФИО" };
  if (names.length > 50) return { error: "За один раз можно добавить до 50 человек" };

  let classId: number | null = null;
  if (role === "student") {
    classId = Number(form.get("classId")) || null;
    if (!classId) return { error: "Для ученика выберите класс" };
  }
  const customLogin = String(form.get("login") ?? "").trim().toLowerCase();
  const customPassword = String(form.get("password") ?? "");
  if (customPassword && customPassword.length < 6) return { error: "Пароль — не короче 6 символов" };
  if (customLogin && !/^[a-z0-9._-]{3,40}$/.test(customLogin)) return { error: "Логин: латиница, цифры, точка (от 3 знаков)" };

  const created: Credential[] = [];
  for (const fullName of names) {
    const login = await freeLogin(names.length === 1 && customLogin ? customLogin : loginFromName(fullName));
    const password = names.length === 1 && customPassword ? customPassword : generatePassword(fullName);
    await db.insert(users).values({ fullName, login, role, classId, passwordHash: hashPassword(password) });
    created.push({ fullName, login, password });
  }
  revalidatePath("/admin", "layout");
  return { created };
}

export async function resetPassword(userId: number): Promise<{ password?: string }> {
  await requireRole("admin");
  const [target] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, Number(userId)));
  if (!target) return {};
  const password = generatePassword(target.fullName);
  await db.update(users).set({ passwordHash: hashPassword(password) }).where(eq(users.id, Number(userId)));
  await db.delete(sessions).where(eq(sessions.userId, Number(userId)));
  return { password };
}

export async function moveStudent(userId: number, classId: number) {
  await requireRole("admin");
  await db.update(users).set({ classId }).where(and(eq(users.id, Number(userId)), eq(users.role, "student")));
  revalidatePath("/admin", "layout");
}

export async function deleteUser(form: FormData) {
  const me = await requireRole("admin");
  const id = Number(form.get("id"));
  if (id === me.id) return;
  await db.delete(users).where(eq(users.id, id));
  revalidatePath("/admin", "layout");
}

export async function createClass(_: FormState, form: FormData): Promise<FormState> {
  await requireRole("admin");
  const grade = Number(form.get("grade"));
  const letter = String(form.get("letter"));
  if (!(GRADES as readonly number[]).includes(grade) || !(LETTERS as readonly string[]).includes(letter)) {
    return { error: "Выберите параллель и букву" };
  }
  const rows = await db.insert(classes).values({ grade, letter }).onConflictDoNothing().returning();
  if (!rows.length) return { error: "Такой класс уже есть" };
  revalidatePath("/admin", "layout");
  return { ok: `Класс ${grade} «${letter}» создан` };
}

export async function deleteClass(form: FormData) {
  await requireRole("admin");
  await db.delete(classes).where(eq(classes.id, Number(form.get("id"))));
  revalidatePath("/admin", "layout");
}

export async function setClassTeachers(_: FormState, form: FormData): Promise<FormState> {
  await requireRole("admin");
  const classId = Number(form.get("classId"));
  const ids = form.getAll("teacher").map(Number).filter(Boolean);
  const valid = ids.length
    ? await db.select({ id: users.id }).from(users).where(and(inArray(users.id, ids), eq(users.role, "teacher")))
    : [];
  // D1 не поддерживает интерактивные транзакции: замена состава — одним пакетом (атомарно)
  const ops = [db.delete(teacherClasses).where(eq(teacherClasses.classId, classId))] as const;
  const batch = valid.length
    ? [...ops, db.insert(teacherClasses).values(valid.map((t) => ({ classId, teacherId: t.id })))]
    : [...ops];
  await db.batch(batch as unknown as [(typeof ops)[0], ...never[]]);
  revalidatePath("/admin", "layout");
  return { ok: "Сохранено" };
}
