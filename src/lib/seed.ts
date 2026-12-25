import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword } from "./password";

let ready = false;

/**
 * Первый запуск на пустой базе: создаёт единственного администратора из переменных окружения.
 * Демо-аккаунтов и тестовых данных нет: всех учеников и учителей создаёт администратор.
 */
export async function ensureAdmin() {
  if (ready) return;
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(724001)`);
    const existing = await tx.select({ id: users.id }).from(users).limit(1);
    if (existing.length) return;

    const login = (process.env.ADMIN_LOGIN ?? "").trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD ?? "";
    if (!/^[a-z0-9._-]{3,40}$/.test(login) || password.length < 8) {
      throw new Error("Первый запуск на пустой базе: задайте ADMIN_LOGIN (латиница, от 3 знаков) и ADMIN_PASSWORD (от 8 знаков)");
    }
    await tx.insert(users).values({
      login,
      passwordHash: hashPassword(password),
      role: "admin",
      fullName: (process.env.ADMIN_NAME ?? "").trim() || "Администратор",
    });
  });
  ready = true;
}
