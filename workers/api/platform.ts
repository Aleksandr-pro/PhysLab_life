/**
 * Платформа: авторизация, классы, ученики, генерация учётных данных.
 * Маршруты подключаются в index.ts через handlePlatform().
 *
 * Схема БД: migrations/0002_platform.sql
 * Генератор логинов/паролей: shared/credentials.ts
 */
import {
  generateLogin,
  generatePassword,
  generateStudentCredentials,
  validateCredentials,
} from "../../shared/credentials";

export interface PlatformEnv {
  DB: D1Database;
  ALLOWED_ORIGIN?: string;
  /** Секрет первого создание администратора (POST /admin/bootstrap). */
  ADMIN_BOOTSTRAP_SECRET?: string;
}

type Role = "admin" | "teacher" | "student";
type UserRow = {
  id: string;
  role: Role;
  login: string;
  full_name: string;
  subject: string | null;
  class_id: string | null;
  is_active: number;
};

const SESSION_COOKIE = "physica_session";
const SESSION_DAYS = 30;
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const enc = new TextEncoder();

function reply(data: unknown, status = 200, origin = "*"): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "content-type,authorization",
      vary: "Origin",
    },
  });
}

/* ---------- Пароли и сессии ---------- */

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100_000, hash: "SHA-256" },
    key,
    256,
  );
  return `pbkdf2$100000$${b64(salt)}$${b64(new Uint8Array(bits))}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const [, iterStr, saltB64, hashB64] = parts;
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  const expected = Uint8Array.from(atob(hashB64), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: Number(iterStr), hash: "SHA-256" },
    key,
    expected.length * 8,
  );
  const actual = new Uint8Array(bits);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
  return diff === 0;
}

async function sha256Hex(s: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return hex(new Uint8Array(digest));
}

function cookieHeader(request: Request, name: string): string | null {
  const raw = request.headers.get("cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

async function createSession(env: PlatformEnv, userId: string, request: Request): Promise<string> {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(token);
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString();
  await env.DB.prepare(
    "INSERT INTO sessions (token_hash, user_id, expires_at, user_agent) VALUES (?, ?, ?, ?)",
  )
    .bind(tokenHash, userId, expires, (request.headers.get("user-agent") || "").slice(0, 300))
    .run();
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`;
};

async function currentUser(env: PlatformEnv, request: Request): Promise<UserRow | null> {
  const token = cookieHeader(request, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT u.id, u.role, u.login, u.full_name, u.subject, u.class_id, u.is_active
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.is_active = 1`,
  )
    .bind(tokenHash)
    .first<UserRow>();
  return row ?? null;
}

async function requireUser(env: PlatformEnv, request: Request, ...roles: Role[]): Promise<{ user: UserRow } | { error: Response }> {
  const user = await currentUser(env, request);
  if (!user) return { error: reply({ error: "Не авторизован" }, 401) };
  if (roles.length && !roles.includes(user.role)) return { error: reply({ error: "Нет доступа" }, 403) };
  return { user };
}

const publicUser = (u: UserRow) => ({
  id: u.id,
  role: u.role,
  login: u.login,
  fullName: u.full_name,
  subject: u.subject,
  classId: u.class_id,
});

/* ---------- Маршруты ---------- */

export async function handlePlatform(request: Request, env: PlatformEnv, url: URL): Promise<Response | null> {
  const path = url.pathname;
  const method = request.method;
  const origin = env.ALLOWED_ORIGIN || "*";
  const body = async <T>() => (await request.json().catch(() => null)) as T | null;

  /* --- Администратор: первичная инициализация --- */
  if (method === "POST" && path === "/admin/bootstrap") {
    const b = await body<{ secret?: string; login?: string; password?: string; fullName?: string }>();
    if (!env.ADMIN_BOOTSTRAP_SECRET || b?.secret !== env.ADMIN_BOOTSTRAP_SECRET)
      return reply({ error: "Неверный секрет" }, 403, origin);
    const existing = await env.DB.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").first();
    if (existing) return reply({ error: "Администратор уже существует" }, 409, origin);
    const login = (b?.login || "").toLowerCase().trim();
    const password = b?.password || "";
    const v = validateCredentials(login, password);
    if (v) return reply({ error: v }, 400, origin);
    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO users (id, role, login, password_hash, full_name) VALUES (?, 'admin', ?, ?, ?)",
    )
      .bind(id, login, await hashPassword(password), (b?.fullName || "Администратор").slice(0, 120))
      .run();
    return reply({ ok: true, login }, 201, origin);
  }

  /* --- Регистрация учителя --- */
  if (method === "POST" && path === "/auth/register") {
    const b = await body<{ fullName?: string; login?: string; password?: string; subject?: string }>();
    const fullName = b?.fullName?.trim().replace(/\s+/g, " ").slice(0, 120);
    const login = b?.login?.toLowerCase().trim() || "";
    const password = b?.password || "";
    if (!fullName) return reply({ error: "Укажите ФИО" }, 400, origin);
    const v = validateCredentials(login, password);
    if (v) return reply({ error: v }, 400, origin);
    const subjects = ["physics", "chemistry", "biology", "geography"];
    const subject: string = b?.subject && subjects.includes(b.subject) ? b.subject : "physics";
    const exists = await env.DB.prepare("SELECT id FROM users WHERE login = ?").bind(login).first();
    if (exists) return reply({ error: "Такой логин уже занят" }, 409, origin);
    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO users (id, role, login, password_hash, full_name, subject) VALUES (?, 'teacher', ?, ?, ?, ?)",
    )
      .bind(id, login, await hashPassword(password), fullName, subject)
      .run();
    const user: UserRow = { id, role: "teacher", login, full_name: fullName, subject, class_id: null, is_active: 1 };
    const setCookie = await createSession(env, id, request);
    return new Response(JSON.stringify({ user: publicUser(user) }), {
      status: 201,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "set-cookie": setCookie,
        "access-control-allow-origin": origin,
        vary: "Origin",
      },
    });
  }

  /* --- Вход / выход / кто я --- */
  if (method === "POST" && path === "/auth/login") {
    const b = await body<{ login?: string; password?: string }>();
    const login = b?.login?.toLowerCase().trim() || "";
    const user = await env.DB.prepare(
      "SELECT id, role, login, password_hash, full_name, subject, class_id, is_active FROM users WHERE login = ?",
    )
      .bind(login)
      .first<UserRow & { password_hash: string }>();
    if (!user || !user.is_active || !(await verifyPassword(b?.password || "", user.password_hash)))
      return reply({ error: "Неверный логин или пароль" }, 401, origin);
    const setCookie = await createSession(env, user.id, request);
    return new Response(JSON.stringify({ user: publicUser(user) }), {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "set-cookie": setCookie,
        "access-control-allow-origin": origin,
        vary: "Origin",
      },
    });
  }

  if (method === "POST" && path === "/auth/logout") {
    const token = cookieHeader(request, SESSION_COOKIE);
    if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
    const res = reply({ ok: true }, 200, origin);
    res.headers.set("set-cookie", `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
    return res;
  }

  if (method === "GET" && path === "/auth/me") {
    const user = await currentUser(env, request);
    if (!user) return reply({ user: null }, 401, origin);
    return reply({ user: publicUser(user) }, 200, origin);
  }

  /* --- Классы --- */
  if (path === "/classes" && method === "GET") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const rows =
      auth.user.role === "admin"
        ? await env.DB.prepare(
            "SELECT c.*, (SELECT COUNT(*) FROM users u WHERE u.class_id = c.id AND u.role='student') AS students FROM classes c ORDER BY c.created_at DESC",
          ).all()
        : await env.DB.prepare(
            "SELECT c.*, (SELECT COUNT(*) FROM users u WHERE u.class_id = c.id AND u.role='student') AS students FROM classes c WHERE c.owner_id = ? ORDER BY c.created_at DESC",
          )
            .bind(auth.user.id)
            .all();
    return reply(
      {
        classes: rows.results.map((r: any) => ({
          id: r.id,
          name: r.name,
          grade: r.grade,
          subject: r.subject,
          archived: !!r.archived,
          students: r.students,
          createdAt: r.created_at,
        })),
      },
      200,
      origin,
    );
  }

  if (path === "/classes" && method === "POST") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const b = await body<{ name?: string; grade?: number; subject?: string }>();
    const name = b?.name?.trim().slice(0, 40);
    if (!name) return reply({ error: "Укажите название класса" }, 400, origin);
    const subject =
      auth.user.role === "teacher"
        ? auth.user.subject || "physics"
        : ["physics", "chemistry", "biology", "geography"].includes(b?.subject || "")
          ? b!.subject
          : "physics";
    const id = crypto.randomUUID();
    const grade = Number.isInteger(b?.grade) ? b!.grade : null;
    await env.DB.prepare("INSERT INTO classes (id, name, grade, subject, owner_id) VALUES (?, ?, ?, ?, ?)")
      .bind(id, name, grade, subject, auth.user.id)
      .run();
    return reply({ class: { id, name, grade, subject, students: 0 } }, 201, origin);
  }

  const classMatch = path.match(/^\/classes\/([0-9a-f-]{36})$/);
  if (classMatch && method === "GET") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const cls = await env.DB.prepare("SELECT * FROM classes WHERE id = ?").bind(classMatch[1]).first<any>();
    if (!cls) return reply({ error: "Класс не найден" }, 404, origin);
    if (auth.user.role === "teacher" && cls.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа к классу" }, 403, origin);
    const students = await env.DB.prepare(
      "SELECT id, full_name AS fullName, login, is_active AS isActive FROM users WHERE class_id = ? AND role = 'student' ORDER BY full_name",
    )
      .bind(cls.id)
      .all();
    const sections = await env.DB.prepare(
      "SELECT id, title, position FROM sections WHERE class_id = ? ORDER BY position",
    )
      .bind(cls.id)
      .all();
    return reply(
      {
        class: { id: cls.id, name: cls.name, grade: cls.grade, subject: cls.subject, archived: !!cls.archived },
        students: students.results,
        sections: sections.results,
      },
      200,
      origin,
    );
  }

  /* --- Ученики: массовое создание --- */
  const studentsMatch = path.match(/^\/classes\/([0-9a-f-]{36})\/students$/);
  if (studentsMatch && method === "GET") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const cls = await env.DB.prepare("SELECT owner_id FROM classes WHERE id = ?").bind(studentsMatch[1]).first<any>();
    if (!cls) return reply({ error: "Класс не найден" }, 404, origin);
    if (auth.user.role === "teacher" && cls.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа к классу" }, 403, origin);
    const students = await env.DB.prepare(
      "SELECT id, full_name AS fullName, login, is_active AS isActive FROM users WHERE class_id = ? AND role = 'student' ORDER BY full_name",
    )
      .bind(studentsMatch[1])
      .all();
    return reply({ students: students.results }, 200, origin);
  }

  if (studentsMatch && method === "POST") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const cls = await env.DB.prepare("SELECT owner_id, subject FROM classes WHERE id = ?").bind(studentsMatch[1]).first<any>();
    if (!cls) return reply({ error: "Класс не найден" }, 404, origin);
    if (auth.user.role === "teacher" && cls.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа к классу" }, 403, origin);
    const b = await body<{ names?: string[] }>();
    const names = (b?.names || []).map((n) => String(n).trim().replace(/\s+/g, " ")).filter(Boolean).slice(0, 50);
    if (!names.length) return reply({ error: "Список ФИО пуст" }, 400, origin);

    const existing = await env.DB.prepare("SELECT login FROM users").all();
    const used = new Set<string>((existing.results as any[]).map((r) => r.login));
    const creds = generateStudentCredentials(names);

    const created: { fullName: string; login: string; password: string }[] = [];
    for (const c of creds) {
      const id = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO users (id, role, login, password_hash, full_name, class_id) VALUES (?, 'student', ?, ?, ?, ?)",
      )
        .bind(id, c.login, await hashPassword(c.password), c.fullName, studentsMatch[1])
        .run();
      created.push(c);
    }
    return reply({ students: created }, 201, origin);
  }

  /* --- Один ученик: добавить / перевыпустить пароль --- */
  const addOneMatch = path.match(/^\/classes\/([0-9a-f-]{36})\/students\/new$/);
  if (addOneMatch && method === "POST") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const cls = await env.DB.prepare("SELECT owner_id FROM classes WHERE id = ?").bind(addOneMatch[1]).first<any>();
    if (!cls) return reply({ error: "Класс не найден" }, 404, origin);
    if (auth.user.role === "teacher" && cls.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа к классу" }, 403, origin);
    const b = await body<{ name?: string }>();
    const fullName = b?.name?.trim().replace(/\s+/g, " ");
    if (!fullName) return reply({ error: "Укажите ФИО" }, 400, origin);
    const existing = await env.DB.prepare("SELECT login FROM users").all();
    const used = new Set<string>((existing.results as any[]).map((r) => r.login));
    const login = generateLogin(fullName, used);
    const password = generatePassword(fullName);
    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO users (id, role, login, password_hash, full_name, class_id) VALUES (?, 'student', ?, ?, ?, ?)",
    )
      .bind(id, login, await hashPassword(password), fullName, addOneMatch[1])
      .run();
    return reply({ student: { id, fullName, login, password } }, 201, origin);
  }

  const pwMatch = path.match(/^\/students\/([0-9a-f-]{36})\/password$/);
  if (pwMatch && method === "POST") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const stu = await env.DB.prepare("SELECT id, class_id, full_name, login FROM users WHERE id = ? AND role = 'student'")
      .bind(pwMatch[1])
      .first<any>();
    if (!stu) return reply({ error: "Ученик не найден" }, 404, origin);
    const cls = await env.DB.prepare("SELECT owner_id FROM classes WHERE id = ?").bind(stu.class_id).first<any>();
    if (auth.user.role === "teacher" && cls?.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    const password = generatePassword(stu.full_name);
    await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(await hashPassword(password), stu.id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(stu.id).run();
    return reply({ login: stu.login, password }, 200, origin);
  }

  return null;
}
