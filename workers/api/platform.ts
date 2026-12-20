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

  /* --- Регистрация учителя (по пригласительному коду админа) --- */
  if (method === "POST" && path === "/auth/register") {
    const b = await body<{ fullName?: string; login?: string; password?: string; subject?: string; inviteCode?: string }>();
    const fullName = b?.fullName?.trim().replace(/\s+/g, " ").slice(0, 120);
    const login = b?.login?.toLowerCase().trim() || "";
    const password = b?.password || "";
    const inviteCode = b?.inviteCode?.trim().toUpperCase() || "";
    if (!fullName) return reply({ error: "Укажите ФИО" }, 400, origin);
    const v = validateCredentials(login, password);
    if (v) return reply({ error: v }, 400, origin);
    const subjects = ["physics", "chemistry", "biology", "geography"];
    const subject: string = b?.subject && subjects.includes(b.subject) ? b.subject : "physics";
    if (!inviteCode) return reply({ error: "Нужен пригласительный код" }, 400, origin);
    const invite = await env.DB.prepare(
      `SELECT code FROM invite_codes
       WHERE code = ? AND used_by IS NULL AND (expires_at IS NULL OR expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now'))`,
    )
      .bind(inviteCode)
      .first();
    if (!invite) return reply({ error: "Пригласительный код недействителен" }, 400, origin);
    const exists = await env.DB.prepare("SELECT id FROM users WHERE login = ?").bind(login).first();
    if (exists) return reply({ error: "Такой логин уже занят" }, 409, origin);
    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO users (id, role, login, password_hash, full_name, subject) VALUES (?, 'teacher', ?, ?, ?, ?)",
    )
      .bind(id, login, await hashPassword(password), fullName, subject)
      .run();
    await env.DB.prepare(
      "UPDATE invite_codes SET used_by = ?, used_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE code = ?",
    )
      .bind(id, inviteCode)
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
    const sectionIds = (sections.results as any[]).map((s) => s.id as string);
    let works: any[] = [];
    if (sectionIds.length) {
      const ph = sectionIds.map(() => "?").join(",");
      works = (
        await env.DB.prepare(
          `SELECT id, section_id AS sectionId, type, title, description, lab_id AS labId,
                  is_published AS isPublished, position
           FROM works WHERE section_id IN (${ph}) ORDER BY position`,
        )
          .bind(...sectionIds)
          .all()
      ).results as any[];
    }
    const sectionsNested = (sections.results as any[]).map((s) => ({
      ...s,
      works: works.filter((w) => w.sectionId === s.id),
    }));
    return reply(
      {
        class: { id: cls.id, name: cls.name, grade: cls.grade, subject: cls.subject, archived: !!cls.archived },
        students: students.results,
        sections: sectionsNested,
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

  /* --- Пригласительные коды (админ) --- */
  /* --- Админка: сводка и пользователи --- */
  if (path === "/admin/stats" && method === "GET") {
    const auth = await requireUser(env, request, "admin");
    if ("error" in auth) return auth.error;
    const s = await env.DB.prepare(
      `SELECT
        (SELECT COUNT(*) FROM users WHERE role = 'teacher') AS teachers,
        (SELECT COUNT(*) FROM users WHERE role = 'student') AS students,
        (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admins,
        (SELECT COUNT(*) FROM classes) AS classes,
        (SELECT COUNT(*) FROM sections) AS sections,
        (SELECT COUNT(*) FROM works) AS works,
        (SELECT COUNT(*) FROM assignments) AS assignments,
        (SELECT COUNT(*) FROM submissions WHERE status = 'submitted') AS submitted,
        (SELECT COUNT(*) FROM grades) AS grades`,
    ).first<any>();
    return reply({ stats: s }, 200, origin);
  }

  if (path === "/admin/users" && method === "GET") {
    const auth = await requireUser(env, request, "admin");
    if ("error" in auth) return auth.error;
    const rows = await env.DB.prepare(
      `SELECT u.id, u.role, u.login, u.full_name AS fullName, u.subject,
              u.is_active AS isActive, u.created_at AS createdAt, c.name AS className
       FROM users u LEFT JOIN classes c ON c.id = u.class_id
       ORDER BY CASE u.role WHEN 'admin' THEN 0 WHEN 'teacher' THEN 1 ELSE 2 END,
                u.created_at
       LIMIT 500`,
    ).all();
    return reply({ users: rows.results }, 200, origin);
  }

  if (path === "/admin/invites" && method === "GET") {
    const auth = await requireUser(env, request, "admin");
    if ("error" in auth) return auth.error;
    const rows = await env.DB.prepare(
      `SELECT i.code, i.created_at AS createdAt, i.expires_at AS expiresAt, i.note,
              i.used_at AS usedAt, u.full_name AS usedBy
       FROM invite_codes i LEFT JOIN users u ON u.id = i.used_by
       ORDER BY i.created_at DESC LIMIT 200`,
    ).all();
    return reply({ invites: rows.results }, 200, origin);
  }

  if (path === "/admin/invites" && method === "POST") {
    const auth = await requireUser(env, request, "admin");
    if ("error" in auth) return auth.error;
    const b = await body<{ count?: number; expiresInDays?: number; note?: string }>();
    const count = Math.min(Math.max(Number(b?.count) || 1, 1), 50);
    const days = Number(b?.expiresInDays) || 0;
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const rand = (n: number) =>
      Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => alphabet[x % alphabet.length]).join("");
    const created: string[] = [];
    for (let i = 0; i < count; i++) {
      const code = `${rand(4)}-${rand(4)}`;
      const expires = days > 0 ? new Date(Date.now() + days * 86400_000).toISOString() : null;
      await env.DB.prepare(
        "INSERT INTO invite_codes (code, created_by, expires_at, note) VALUES (?, ?, ?, ?)",
      )
        .bind(code, auth.user.id, expires, (b?.note || "").slice(0, 120) || null)
        .run();
      created.push(code);
    }
    return reply({ codes: created }, 201, origin);
  }

  /* --- Разделы (внутри класса) --- */
  const sectionByClass = path.match(/^\/classes\/([0-9a-f-]{36})\/sections$/);
  if (sectionByClass && method === "POST") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const cls = await env.DB.prepare("SELECT owner_id FROM classes WHERE id = ?").bind(sectionByClass[1]).first<any>();
    if (!cls) return reply({ error: "Класс не найден" }, 404, origin);
    if (auth.user.role === "teacher" && cls.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    const b = await body<{ title?: string }>();
    const title = b?.title?.trim().slice(0, 120);
    if (!title) return reply({ error: "Укажите название раздела" }, 400, origin);
    const pos = await env.DB.prepare("SELECT COALESCE(MAX(position), -1) + 1 AS p FROM sections WHERE class_id = ?")
      .bind(sectionByClass[1])
      .first<{ p: number }>();
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO sections (id, class_id, title, position, created_by) VALUES (?, ?, ?, ?, ?)")
      .bind(id, sectionByClass[1], title, pos?.p ?? 0, auth.user.id)
      .run();
    return reply({ section: { id, title, position: pos?.p ?? 0, works: [] } }, 201, origin);
  }

  const sectionMatch = path.match(/^\/sections\/([0-9a-f-]{36})$/);
  if (sectionMatch && method === "PATCH") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const sec = await env.DB.prepare(
      "SELECT s.*, c.owner_id AS owner_id FROM sections s JOIN classes c ON c.id = s.class_id WHERE s.id = ?",
    )
      .bind(sectionMatch[1])
      .first<any>();
    if (!sec) return reply({ error: "Раздел не найден" }, 404, origin);
    if (auth.user.role === "teacher" && sec.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    const b = await body<{ title?: string; position?: number }>();
    const title = b?.title?.trim().slice(0, 120);
    if (title) await env.DB.prepare("UPDATE sections SET title = ? WHERE id = ?").bind(title, sec.id).run();
    if (Number.isInteger(b?.position))
      await env.DB.prepare("UPDATE sections SET position = ? WHERE id = ?").bind(b!.position!, sec.id).run();
    return reply({ ok: true }, 200, origin);
  }

  if (sectionMatch && method === "DELETE") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const sec = await env.DB.prepare(
      "SELECT s.*, c.owner_id AS owner_id FROM sections s JOIN classes c ON c.id = s.class_id WHERE s.id = ?",
    )
      .bind(sectionMatch[1])
      .first<any>();
    if (!sec) return reply({ error: "Раздел не найден" }, 404, origin);
    if (auth.user.role === "teacher" && sec.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    await env.DB.prepare("DELETE FROM sections WHERE id = ?").bind(sec.id).run();
    return reply({ ok: true }, 200, origin);
  }

  /* --- Работы (practical / lab / visualization) --- */
  const worksBySection = path.match(/^\/sections\/([0-9a-f-]{36})\/works$/);
  if (worksBySection && method === "POST") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const sec = await env.DB.prepare(
      "SELECT s.*, c.owner_id AS owner_id FROM sections s JOIN classes c ON c.id = s.class_id WHERE s.id = ?",
    )
      .bind(worksBySection[1])
      .first<any>();
    if (!sec) return reply({ error: "Раздел не найден" }, 404, origin);
    if (auth.user.role === "teacher" && sec.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    const b = await body<{ type?: string; title?: string; description?: string; labId?: string; content?: unknown }>();
    const type = ["practical", "lab", "visualization"].includes(b?.type || "") ? b!.type! : "practical";
    const title = b?.title?.trim().slice(0, 160);
    if (!title) return reply({ error: "Укажите название работы" }, 400, origin);
    const content =
      b?.content && typeof b.content === "object" && !Array.isArray(b.content)
        ? JSON.stringify(b.content).slice(0, 20000)
        : "{}";
    const pos = await env.DB.prepare("SELECT COALESCE(MAX(position), -1) + 1 AS p FROM works WHERE section_id = ?")
      .bind(sec.id)
      .first<{ p: number }>();
    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO works (id, section_id, type, title, description, lab_id, content, position, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(id, sec.id, type, title, (b?.description || "").slice(0, 2000) || null, (b?.labId || "").slice(0, 50) || null, content, pos?.p ?? 0, auth.user.id)
      .run();
    return reply({ work: { id, sectionId: sec.id, type, title } }, 201, origin);
  }

  const workMatch = path.match(/^\/works\/([0-9a-f-]{36})$/);
  if (workMatch && method === "PATCH") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const w = await env.DB.prepare(
      "SELECT w.*, c.owner_id AS owner_id FROM works w JOIN sections s ON s.id = w.section_id JOIN classes c ON c.id = s.class_id WHERE w.id = ?",
    )
      .bind(workMatch[1])
      .first<any>();
    if (!w) return reply({ error: "Работа не найдена" }, 404, origin);
    if (auth.user.role === "teacher" && w.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    const b = await body<{ type?: string; title?: string; description?: string; labId?: string; isPublished?: boolean }>();
    const sets: string[] = [];
    const vals: (string | number | null)[] = [];
    if (b?.title !== undefined) { sets.push("title = ?"); vals.push(b.title.trim().slice(0, 160)); }
    if (b?.description !== undefined) { sets.push("description = ?"); vals.push(b.description.slice(0, 2000) || null); }
    if (b?.type && ["practical", "lab", "visualization"].includes(b.type)) { sets.push("type = ?"); vals.push(b.type); }
    if (b?.labId !== undefined) { sets.push("lab_id = ?"); vals.push(b.labId.slice(0, 50) || null); }
    if (b?.isPublished !== undefined) { sets.push("is_published = ?"); vals.push(b.isPublished ? 1 : 0); }
    if (sets.length) {
      vals.push(w.id);
      await env.DB.prepare(`UPDATE works SET ${sets.join(", ")} WHERE id = ?`).bind(...vals).run();
    }
    return reply({ ok: true }, 200, origin);
  }

  if (workMatch && method === "DELETE") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const w = await env.DB.prepare(
      "SELECT w.*, c.owner_id AS owner_id FROM works w JOIN sections s ON s.id = w.section_id JOIN classes c ON c.id = s.class_id WHERE w.id = ?",
    )
      .bind(workMatch[1])
      .first<any>();
    if (!w) return reply({ error: "Работа не найдена" }, 404, origin);
    if (auth.user.role === "teacher" && w.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    await env.DB.prepare("DELETE FROM works WHERE id = ?").bind(w.id).run();
    return reply({ ok: true }, 200, origin);
  }

  /* --- Назначения --- */
  const assignMatch = path.match(/^\/works\/([0-9a-f-]{36})\/assign$/);
  if (assignMatch && method === "POST") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const w = await env.DB.prepare(
      `SELECT w.id, s.class_id, c.owner_id FROM works w
       JOIN sections s ON s.id = w.section_id JOIN classes c ON c.id = s.class_id WHERE w.id = ?`,
    )
      .bind(assignMatch[1])
      .first<any>();
    if (!w) return reply({ error: "Работа не найдена" }, 404, origin);
    if (auth.user.role === "teacher" && w.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    const b = await body<{ note?: string; dueAt?: string }>();
    const id = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO assignments (id, work_id, class_id, assigned_by, note, due_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (work_id, class_id) DO UPDATE SET note = excluded.note, due_at = excluded.due_at`,
    )
      .bind(id, w.id, w.class_id, auth.user.id, (b?.note || "").slice(0, 500) || null, b?.dueAt || null)
      .run();
    const row = await env.DB.prepare("SELECT id FROM assignments WHERE work_id = ? AND class_id = ?")
      .bind(w.id, w.class_id)
      .first<{ id: string }>();
    return reply({ assignmentId: row?.id ?? id }, 201, origin);
  }

  const assignmentsByClass = path.match(/^\/classes\/([0-9a-f-]{36})\/assignments$/);
  if (assignmentsByClass && method === "GET") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const cls = await env.DB.prepare("SELECT owner_id FROM classes WHERE id = ?").bind(assignmentsByClass[1]).first<any>();
    if (!cls) return reply({ error: "Класс не найден" }, 404, origin);
    if (auth.user.role === "teacher" && cls.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    const rows = await env.DB.prepare(
      `SELECT a.id, a.note, a.due_at AS dueAt, a.assigned_at AS assignedAt,
              w.title, w.type, w.lab_id AS labId, sec.title AS sectionTitle,
              (SELECT COUNT(*) FROM users u WHERE u.class_id = a.class_id AND u.role = 'student') AS total,
              (SELECT COUNT(*) FROM submissions sub WHERE sub.assignment_id = a.id AND sub.status = 'submitted') AS submitted,
              (SELECT COUNT(*) FROM grades g JOIN submissions sub2 ON sub2.id = g.submission_id
                WHERE sub2.assignment_id = a.id) AS graded
       FROM assignments a
       JOIN works w ON w.id = a.work_id
       JOIN sections sec ON sec.id = w.section_id
       WHERE a.class_id = ?
       ORDER BY a.assigned_at DESC`,
    )
      .bind(assignmentsByClass[1])
      .all();
    return reply({ assignments: rows.results }, 200, origin);
  }

  const assignmentMatch = path.match(/^\/assignments\/([0-9a-f-]{36})$/);
  if (assignmentMatch && method === "DELETE") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const a = await env.DB.prepare(
      "SELECT a.*, c.owner_id FROM assignments a JOIN classes c ON c.id = a.class_id WHERE a.id = ?",
    )
      .bind(assignmentMatch[1])
      .first<any>();
    if (!a) return reply({ error: "Назначение не найдено" }, 404, origin);
    if (auth.user.role === "teacher" && a.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    await env.DB.prepare("DELETE FROM assignments WHERE id = ?").bind(a.id).run();
    return reply({ ok: true }, 200, origin);
  }

  if (assignmentMatch && method === "POST") {
    // ученик отмечает уведомление прочитанным
    const auth = await requireUser(env, request, "student");
    if ("error" in auth) return auth.error;
    const a = await env.DB.prepare("SELECT id, class_id FROM assignments WHERE id = ?").bind(assignmentMatch[1]).first<any>();
    if (!a) return reply({ error: "Назначение не найдено" }, 404, origin);
    if (a.class_id !== auth.user.class_id) return reply({ error: "Нет доступа" }, 403, origin);
    await env.DB.prepare(
      "INSERT OR IGNORE INTO assignment_reads (assignment_id, student_id) VALUES (?, ?)",
    )
      .bind(a.id, auth.user.id)
      .run();
    return reply({ ok: true }, 200, origin);
  }

  /* --- Лента назначений ученика --- */
  if (path === "/student/assignments" && method === "GET") {
    const auth = await requireUser(env, request, "student", "admin");
    if ("error" in auth) return auth.error;
    if (!auth.user.class_id) return reply({ assignments: [] }, 200, origin);
    const rows = await env.DB.prepare(
      `SELECT a.id, a.note, a.due_at AS dueAt, a.assigned_at AS assignedAt,
              w.title, w.type, w.lab_id AS labId, sec.title AS sectionTitle,
              CASE WHEN r.student_id IS NULL THEN 0 ELSE 1 END AS readFlag,
              sub.status AS submissionStatus, sub.submitted_at AS submittedAt,
              g.score AS score, g.comment AS gradeComment
       FROM assignments a
       JOIN works w ON w.id = a.work_id
       JOIN sections sec ON sec.id = w.section_id
       LEFT JOIN assignment_reads r ON r.assignment_id = a.id AND r.student_id = ?
       LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
       LEFT JOIN grades g ON g.submission_id = sub.id
       WHERE a.class_id = ?
       ORDER BY a.assigned_at DESC`,
    )
      .bind(auth.user.id, auth.user.id, auth.user.class_id)
      .all();
    return reply({ assignments: rows.results }, 200, origin);
  }

  /* ===== Слой 2: рабочее пространство ученика, сдачи и оценки ===== */

  // Ученик: работа с контентом (этапы) для рабочего пространства
  const studentAssignmentMatch = path.match(/^\/student\/assignments\/([0-9a-f-]{36})$/);
  if (studentAssignmentMatch && method === "GET") {
    const auth = await requireUser(env, request, "student");
    if ("error" in auth) return auth.error;
    const id = studentAssignmentMatch[1];
    const a = await env.DB.prepare(
      `SELECT a.*, w.title, w.type, w.description, w.lab_id, w.content, s.title AS section_title
       FROM assignments a
       JOIN works w ON w.id = a.work_id
       JOIN sections s ON s.id = w.section_id
       WHERE a.id = ?`,
    )
      .bind(id)
      .first<any>();
    if (!a) return reply({ error: "Назначение не найдено" }, 404, origin);
    if (a.class_id !== auth.user.class_id) return reply({ error: "Нет доступа" }, 403, origin);
    const sub = await env.DB.prepare(
      "SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ?",
    )
      .bind(id, auth.user.id)
      .first<any>();
    const grade = sub
      ? await env.DB.prepare("SELECT score, comment FROM grades WHERE submission_id = ?")
          .bind(sub.id)
          .first<any>()
      : null;
    const read = await env.DB.prepare(
      "SELECT 1 AS r FROM assignment_reads WHERE assignment_id = ? AND student_id = ?",
    )
      .bind(id, auth.user.id)
      .first<any>();
    return reply(
      {
        assignment: { id: a.id, note: a.note, dueAt: a.due_at, assignedAt: a.assigned_at },
        work: {
          title: a.title,
          type: a.type,
          description: a.description,
          labId: a.lab_id,
          sectionTitle: a.section_title,
          content: JSON.parse(a.content || "{}"),
        },
        submission: sub
          ? {
              id: sub.id,
              status: sub.status,
              payload: JSON.parse(sub.payload || "{}"),
              submittedAt: sub.submitted_at,
            }
          : null,
        grade: grade || null,
        readFlag: read ? 1 : 0,
      },
      200,
      origin,
    );
  }

  // Ученик: автосейв черновика / автоотправка по завершении этапов
  if (path === "/submissions" && method === "POST") {
    const auth = await requireUser(env, request, "student");
    if ("error" in auth) return auth.error;
    const b = await body<{
      assignmentId?: string;
      payload?: Record<string, unknown>;
      submit?: boolean;
    }>();
    const assignmentId = String(b?.assignmentId || "");
    const payload = b?.payload;
    const submit = !!b?.submit;
    if (!assignmentId || typeof payload !== "object" || payload === null) {
      return reply({ error: "assignmentId и payload обязательны" }, 400, origin);
    }
    const a = await env.DB.prepare("SELECT id, class_id FROM assignments WHERE id = ?")
      .bind(assignmentId)
      .first<any>();
    if (!a) return reply({ error: "Назначение не найдено" }, 404, origin);
    if (a.class_id !== auth.user.class_id) return reply({ error: "Нет доступа" }, 403, origin);
    const now = new Date().toISOString();
    const existing = await env.DB.prepare(
      "SELECT id, status FROM submissions WHERE assignment_id = ? AND student_id = ?",
    )
      .bind(assignmentId, auth.user.id)
      .first<any>();
    if (existing) {
      if (existing.status === "submitted")
        return reply({ error: "Работа уже отправлена" }, 409, origin);
      await env.DB.prepare(
        `UPDATE submissions
         SET payload = ?, status = ?,
             submitted_at = CASE WHEN ? = 1 THEN ? ELSE submitted_at END,
             updated_at = ?
         WHERE id = ?`,
      )
        .bind(
          JSON.stringify(payload),
          submit ? "submitted" : "draft",
          submit ? 1 : 0,
          now,
          now,
          existing.id,
        )
        .run();
      return reply({ id: existing.id, status: submit ? "submitted" : "draft" }, 200, origin);
    }
    const id = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO submissions (id, assignment_id, student_id, status, payload, submitted_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        id,
        assignmentId,
        auth.user.id,
        submit ? "submitted" : "draft",
        JSON.stringify(payload),
        submit ? now : null,
        now,
      )
      .run();
    return reply({ id, status: submit ? "submitted" : "draft" }, 201, origin);
  }

  // Ученик: свои оценки
  if (path === "/student/grades" && method === "GET") {
    const auth = await requireUser(env, request, "student");
    if ("error" in auth) return auth.error;
    const rows = await env.DB.prepare(
      `SELECT g.score, g.comment, g.created_at AS gradedAt, w.title, w.type,
              s.title AS section_title, sub.submitted_at
       FROM grades g
       JOIN submissions sub ON sub.id = g.submission_id
       JOIN assignments a ON a.id = sub.assignment_id
       JOIN works w ON w.id = a.work_id
       JOIN sections s ON s.id = w.section_id
       WHERE sub.student_id = ?
       ORDER BY g.created_at DESC`,
    )
      .bind(auth.user.id)
      .all();
    return reply(
      {
        grades: rows.results.map((r: any) => ({
          score: r.score,
          comment: r.comment,
          gradedAt: r.gradedAt,
          title: r.title,
          type: r.type,
          sectionTitle: r.section_title,
          submittedAt: r.submitted_at,
        })),
      },
      200,
      origin,
    );
  }

  // Учитель/админ: все работы одного ученика класса (для выставления оценок)
  const studentSubsMatch = path.match(
    /^\/classes\/([0-9a-f-]{36})\/students\/([0-9a-f-]{36})\/submissions$/,
  );
  if (studentSubsMatch && method === "GET") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const [, clsId, studentId] = studentSubsMatch;
    const cls = await env.DB.prepare("SELECT id, owner_id FROM classes WHERE id = ?")
      .bind(clsId)
      .first<any>();
    if (!cls) return reply({ error: "Класс не найден" }, 404, origin);
    if (auth.user.role === "teacher" && cls.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    const rows = await env.DB.prepare(
      `SELECT a.id AS assignment_id, w.title, w.type, s.title AS section_title, a.due_at,
              sub.id AS submission_id, sub.status, sub.payload, sub.submitted_at,
              g.score, g.comment
       FROM assignments a
       JOIN works w ON w.id = a.work_id
       JOIN sections s ON s.id = w.section_id
       LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
       LEFT JOIN grades g ON g.submission_id = sub.id
       WHERE a.class_id = ?
       ORDER BY a.assigned_at DESC`,
    )
      .bind(studentId, clsId)
      .all();
    return reply(
      {
        items: rows.results.map((r: any) => ({
          assignmentId: r.assignment_id,
          title: r.title,
          type: r.type,
          sectionTitle: r.section_title,
          dueAt: r.due_at,
          submissionId: r.submission_id,
          status: r.status || null,
          payload: r.payload ? JSON.parse(r.payload) : null,
          submittedAt: r.submitted_at,
          score: r.score ?? null,
          comment: r.comment ?? null,
        })),
      },
      200,
      origin,
    );
  }

  // Оценка 0..10 (учитель-владелец класса или админ); только для сданной работы
  const gradeMatch = path.match(/^\/submissions\/([0-9a-f-]{36})\/grade$/);
  if (gradeMatch && method === "POST") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const sub = await env.DB.prepare(
      `SELECT sub.id, sub.status, a.class_id
       FROM submissions sub JOIN assignments a ON a.id = sub.assignment_id
       WHERE sub.id = ?`,
    )
      .bind(gradeMatch[1])
      .first<any>();
    if (!sub) return reply({ error: "Сдача не найдена" }, 404, origin);
    const cls = await env.DB.prepare("SELECT owner_id FROM classes WHERE id = ?")
      .bind(sub.class_id)
      .first<any>();
    if (auth.user.role === "teacher" && cls?.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    if (sub.status !== "submitted")
      return reply({ error: "Работа ещё не сдана" }, 400, origin);
    const b = await body<{ score?: number; comment?: string }>();
    const score = Number(b?.score);
    if (!Number.isInteger(score) || score < 0 || score > 10)
      return reply({ error: "Оценка должна быть целым числом 0..10" }, 400, origin);
    const comment = typeof b?.comment === "string" ? b.comment.slice(0, 500) : null;
    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO grades (submission_id, score, comment, teacher_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(submission_id) DO UPDATE SET
         score = excluded.score, comment = excluded.comment,
         teacher_id = excluded.teacher_id, updated_at = excluded.updated_at`,
    )
      .bind(gradeMatch[1], score, comment, auth.user.id, now, now)
      .run();
    return reply({ ok: true, score }, 200, origin);
  }

  // Снять оценку
  if (gradeMatch && method === "DELETE") {
    const auth = await requireUser(env, request, "teacher", "admin");
    if ("error" in auth) return auth.error;
    const sub = await env.DB.prepare(
      `SELECT sub.id, a.class_id
       FROM submissions sub JOIN assignments a ON a.id = sub.assignment_id
       WHERE sub.id = ?`,
    )
      .bind(gradeMatch[1])
      .first<any>();
    if (!sub) return reply({ error: "Сдача не найдена" }, 404, origin);
    const cls = await env.DB.prepare("SELECT owner_id FROM classes WHERE id = ?")
      .bind(sub.class_id)
      .first<any>();
    if (auth.user.role === "teacher" && cls?.owner_id !== auth.user.id)
      return reply({ error: "Нет доступа" }, 403, origin);
    await env.DB.prepare("DELETE FROM grades WHERE submission_id = ?").bind(gradeMatch[1]).run();
    return reply({ ok: true }, 200, origin);
  }

  return null;
}
