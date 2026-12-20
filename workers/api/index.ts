export interface Env {
  DB: D1Database;
  ROOM_HUB: DurableObjectNamespace<RoomHub>;
  ALLOWED_ORIGIN?: string;
  /** Секрет создания первого администратора (POST /admin/bootstrap). */
  ADMIN_BOOTSTRAP_SECRET?: string;
}

type RoomHub = import("./room-hub").RoomHub;
import { ensureSchema } from "./schema";
import { handlePlatform } from "./platform";
const json = (data: unknown, status = 200, origin = "*") => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": origin, "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type,authorization", "vary": "Origin" } });
const code = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), n => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32]).join("");
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), n => n.toString(16).padStart(2, "0")).join("");

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const reply = (data: unknown, status = 200) => json(data, status, env.ALLOWED_ORIGIN || "*");
    const headers = { "access-control-allow-origin": env.ALLOWED_ORIGIN || "*", "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type,authorization", "vary": "Origin" };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const url = new URL(request.url);
    // Прод-БД пустая: схема создаётся при первом запросе (см. schema.ts)
    await ensureSchema(env.DB);
    if (url.pathname === "/health") return reply({ ok: true, service: "physica-api", timestamp: new Date().toISOString() });
    if (url.pathname === "/ws") {
      const roomCode = (url.searchParams.get("code") || "").toUpperCase();
      if (!roomCode || request.headers.get("upgrade")?.toLowerCase() !== "websocket") return reply({ error: "WebSocket upgrade and room code are required" }, 400);
      const room = await env.DB.prepare("SELECT code FROM rooms WHERE code = ? AND status = 'active'").bind(roomCode).first();
      if (!room) return reply({ error: "Room not found or closed" }, 404);
      return env.ROOM_HUB.get(env.ROOM_HUB.idFromName(roomCode)).fetch(request);
    }
    // Платформа: auth, классы, ученики (см. platform.ts, миграция 0002)
    const platformResponse = await handlePlatform(request, env, url);
    if (platformResponse) return platformResponse;

    const roomMatch = url.pathname.match(/^\/rooms\/([A-Z0-9]{6})$/i);
    const joinMatch = url.pathname.match(/^\/rooms\/([A-Z0-9]{6})\/join$/i);
    if (request.method === "POST" && url.pathname === "/rooms") {
      const body = await request.json().catch(() => null) as { title?: string; labId?: string; teacherName?: string } | null;
      if (!body) return reply({ error: "Invalid JSON" }, 400);
      let roomCode = code();
      for (let i = 0; i < 4; i++) {
        const exists = await env.DB.prepare("SELECT code FROM rooms WHERE code = ?").bind(roomCode).first();
        if (!exists) break;
        roomCode = code();
      }
      const teacherToken = token();
      await env.DB.prepare("INSERT INTO rooms (code, title, lab_id, teacher_name, teacher_token) VALUES (?, ?, ?, ?, ?)")
        .bind(roomCode, (body.title || "Занятие").slice(0, 120), (body.labId || "density").slice(0, 50), (body.teacherName || "Учитель").slice(0, 80), teacherToken).run();
      return reply({ code: roomCode, teacherToken, websocket: `/ws?code=${roomCode}` }, 201);
    }
    if (request.method === "GET" && roomMatch) {
      const room = await env.DB.prepare("SELECT code, title, lab_id AS labId, status, created_at AS createdAt FROM rooms WHERE code = ?").bind(roomMatch[1].toUpperCase()).first();
      if (!room) return reply({ error: "Room not found" }, 404);
      const participants = await env.DB.prepare("SELECT id, display_name AS name, joined_at AS joinedAt FROM participants WHERE room_code = ? ORDER BY joined_at").bind(roomMatch[1].toUpperCase()).all();
      return reply({ ...room, participants: participants.results });
    }
    if (request.method === "POST" && joinMatch) {
      const roomCode = joinMatch[1].toUpperCase();
      const room = await env.DB.prepare("SELECT code FROM rooms WHERE code = ? AND status = 'active'").bind(roomCode).first();
      if (!room) return reply({ error: "Room not found or closed" }, 404);
      const body = await request.json().catch(() => null) as { name?: string; resumeToken?: string } | null;
      const name = body?.name?.trim().slice(0, 80);
      if (!name) return reply({ error: "Student name is required" }, 400);
      const resumeToken = body?.resumeToken || token();
      const id = crypto.randomUUID();
      await env.DB.prepare("INSERT INTO participants (id, room_code, display_name, resume_token) VALUES (?, ?, ?, ?)").bind(id, roomCode, name, resumeToken).run();
      return reply({ id, roomCode, name, resumeToken }, 201);
    }
    return reply({ error: "Not found" }, 404);
  }
};

export { RoomHub } from "./room-hub";
