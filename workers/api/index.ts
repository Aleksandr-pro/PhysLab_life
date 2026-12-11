export interface Env {
  DB: D1Database;
  ROOM_HUB: DurableObjectNamespace;
  ROOM_CREATE_LIMITER: RateLimiterBinding;
  ROOM_JOIN_LIMITER: RateLimiterBinding;
  ACCOUNT_LOGIN_LIMITER: RateLimiterBinding;
  ALLOWED_ORIGINS?: string;
  ROOM_TTL_HOURS?: string;
  ADMIN_SETUP_SECRET?: string;
}

interface RateLimiterBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}
type Role = "teacher" | "student";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_BODY_BYTES = 16 * 1024;
const ROOM_CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;

class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

function response(data: unknown, status = 200, origin?: string, requestId = crypto.randomUUID()): Response {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "x-request-id": requestId,
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "authorization,content-type",
    "vary": "Origin",
  });
  if (origin) headers.set("access-control-allow-origin", origin);
  return new Response(JSON.stringify(data), { status, headers });
}

function randomHex(bytes = 32): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), n => n.toString(16).padStart(2, "0")).join("");
}
function roomCode(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), n => CODE_ALPHABET[n & 31]).join("");
}
async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}
function constantTimeEqual(a:string,b:string):boolean {
  let diff=a.length^b.length;const max=Math.max(a.length,b.length);
  for(let i=0;i<max;i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);
  return diff===0;
}
async function passwordHash(password: string, saltHex: string): Promise<string> {
  const salt = Uint8Array.from(saltHex.match(/.{2}/g) || [], pair => parseInt(pair, 16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 210_000 }, key, 256);
  return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, "0")).join("");
}
function validateEmail(value: unknown): string {
  if (typeof value !== "string") throw new ApiError(400, "Valid email is required");
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "Valid email is required");
  return email;
}
async function accountForToken(env: Env, token: string): Promise<{id:string; email:string; displayName:string; role:"admin"|"teacher"; mustChangePassword:number} | null> {
  return env.DB.prepare(`SELECT a.id, a.email, a.display_name AS displayName, a.role, a.must_change_password AS mustChangePassword FROM account_sessions s
    JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>? AND a.status='active'`)
    .bind(await sha256(token), new Date().toISOString()).first();
}
function normalizeName(value: unknown, label: string, max = 80): string {
  if (typeof value !== "string") throw new ApiError(400, `${label} is required`);
  const name = value.trim().replace(/\s+/g, " ");
  if (!name || name.length > max || /[\u0000-\u001f\u007f]/.test(name)) throw new ApiError(400, `${label} must be 1–${max} characters`);
  return name;
}
function bearer(request: Request): string | null {
  const value = request.headers.get("authorization");
  const match = value?.match(/^Bearer ([a-f0-9]{64})$/i);
  return match?.[1] ?? null;
}
function studentCode(request:Request):string|null {
  const value=request.headers.get("authorization")||"";const match=value.match(/^Bearer ((?:[a-f0-9]{12}|[a-f0-9]{32}))$/i);return match?.[1]||null;
}
function accountToken(request: Request): string | null {
  const headerToken=bearer(request);
  if(headerToken)return headerToken;
  const cookie=request.headers.get("cookie")||"";
  const match=cookie.match(/(?:^|;\s*)physica_session=([a-f0-9]{64})(?:;|$)/i);
  return match?.[1]||null;
}
async function readJson(request: Request, maxBytes = MAX_BODY_BYTES): Promise<Record<string, unknown>> {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes) throw new ApiError(413, "Request body is too large");
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) throw new ApiError(413, "Request body is too large");
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new ApiError(400, "Invalid JSON body"); }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiError(400, "Expected a JSON object");
  return value as Record<string, unknown>;
}
function parseJsonObject(value: unknown, maxBytes: number): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiError(400, "Expected a JSON object");
  const text = JSON.stringify(value);
  if (new TextEncoder().encode(text).byteLength > maxBytes) throw new ApiError(413, "Payload is too large");
  return value as Record<string, unknown>;
}
function clientKey(request: Request): string {
  // CF-Connecting-IP is assigned by Cloudflare at its edge and is not user-controlled.
  return request.headers.get("cf-connecting-ip") || "unknown-client";
}
function isoAfter(minutes: number): string { return new Date(Date.now() + minutes * 60_000).toISOString(); }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const requestId = crypto.randomUUID();
    const requestOrigin = request.headers.get("origin") || undefined;
    const allowedOrigins = new Set((env.ALLOWED_ORIGINS || "http://localhost:3000").split(",").map(value => value.trim()).filter(Boolean));
    if (requestOrigin && !allowedOrigins.has(requestOrigin)) return response({ error: "Origin not allowed", requestId }, 403, undefined, requestId);
    const origin = requestOrigin && allowedOrigins.has(requestOrigin) ? requestOrigin : undefined;
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "access-control-allow-origin": origin || "null", "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "authorization,content-type", "access-control-max-age": "600", "vary": "Origin",
    } });
    const reply = (data: unknown, status = 200) => response(data, status, origin, requestId);

    try {
      const url = new URL(request.url);
      if (request.method === "GET" && url.pathname === "/health") return reply({ ok: true, service: "physica-api", requestId });
      if (request.method === "GET" && url.pathname === "/health/ready") {
        await env.DB.prepare("SELECT 1 AS ready").first();
        return reply({ ok: true, database: "ready", requestId });
      }
      if(url.pathname==="/ws"||url.pathname.startsWith("/rooms"))throw new ApiError(410,"Group rooms are retired. Use class assignments instead.");

      if (request.method === "POST" && url.pathname === "/auth/bootstrap") {
        const bootstrapLimit=await env.ACCOUNT_LOGIN_LIMITER.limit({key:clientKey(request)});
        if(!bootstrapLimit.success)throw new ApiError(429,"Too many setup attempts");
        if (!env.ADMIN_SETUP_SECRET || env.ADMIN_SETUP_SECRET.length < 24) throw new ApiError(503, "Administrator bootstrap is not configured");
        const body = await readJson(request);
        if (typeof body.setupSecret !== "string" || !constantTimeEqual(await sha256(body.setupSecret),await sha256(env.ADMIN_SETUP_SECRET))) throw new ApiError(403, "Invalid setup secret");
        const exists = await env.DB.prepare("SELECT id FROM accounts WHERE role='admin' LIMIT 1").first();
        if (exists) throw new ApiError(409, "Initial administrator has already been created");
        const email = validateEmail(body.email);
        const displayName = normalizeName(body.displayName, "displayName");
        if (typeof body.password !== "string" || body.password.length < 12 || body.password.length > 128) throw new ApiError(400, "Password must be 12–128 characters");
        const salt = randomHex(16); const now = new Date().toISOString(); const id = crypto.randomUUID();
        const created=await env.DB.prepare(`INSERT INTO accounts (id,email,display_name,role,password_salt,password_hash,created_at,updated_at)
          SELECT ?,?,?,'admin',?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE role='admin')`)
          .bind(id,email,displayName,salt,await passwordHash(body.password,salt),now,now).run();
        if(!created.meta.changes)throw new ApiError(409,"Initial administrator has already been created");
        return reply({ id, email, displayName, role: "admin" }, 201);
      }
      if (request.method === "POST" && url.pathname === "/auth/login") {
        const limit=await env.ACCOUNT_LOGIN_LIMITER.limit({key:clientKey(request)});
        if(!limit.success)throw new ApiError(429,"Too many login attempts; wait before trying again");
        const body = await readJson(request, 2048); const email = validateEmail(body.email);
        if (typeof body.password !== "string" || body.password.length > 128) throw new ApiError(401, "Email or password is incorrect");
        const account = await env.DB.prepare("SELECT id,email,display_name AS displayName,role,password_salt AS salt,password_hash AS hash,must_change_password AS mustChangePassword FROM accounts WHERE email=? AND status='active'")
          .bind(email).first<{id:string;email:string;displayName:string;role:"admin"|"teacher";salt:string;hash:string;mustChangePassword:number}>();
        const salt = account?.salt || "00000000000000000000000000000000";
        const candidate = await passwordHash(body.password,salt);
        if (!account || candidate !== account.hash) throw new ApiError(401, "Email or password is incorrect");
        const token = randomHex(); const now = new Date().toISOString(); const expiresAt = new Date(Date.now()+7*24*60*60_000).toISOString();
        await env.DB.prepare("INSERT INTO account_sessions (token_hash,account_id,expires_at,created_at,last_seen_at) VALUES (?,?,?,?,?)")
          .bind(await sha256(token),account.id,expiresAt,now,now).run();
        const result=reply({ expiresAt, account: {id:account.id,email:account.email,displayName:account.displayName,role:account.role,mustChangePassword:!!account.mustChangePassword} });
        result.headers.append("set-cookie",`physica_session=${token}; Path=/; HttpOnly${new URL(request.url).protocol==="https:"?"; Secure":""}; SameSite=Lax; Max-Age=604800`);
        return result;
      }
      if (request.method === "GET" && url.pathname === "/auth/me") {
        const token = accountToken(request); const account = token ? await accountForToken(env,token) : null;
        if (!account) throw new ApiError(401,"Sign in required");
        return reply({account:{...account,mustChangePassword:!!account.mustChangePassword}});
      }
      if (request.method === "POST" && url.pathname === "/auth/change-password") {
        const token=accountToken(request);const account=token?await accountForToken(env,token):null;
        if(!token||!account)throw new ApiError(401,"Sign in required");
        const body=await readJson(request,2048);
        if(typeof body.currentPassword!=="string"||typeof body.newPassword!=="string"||body.newPassword.length<12||body.newPassword.length>128)throw new ApiError(400,"New password must be 12–128 characters");
        const stored=await env.DB.prepare("SELECT password_salt AS salt,password_hash AS hash FROM accounts WHERE id=? AND status='active'").bind(account.id).first<{salt:string;hash:string}>();
        if(!stored||!constantTimeEqual(await passwordHash(body.currentPassword,stored.salt),stored.hash))throw new ApiError(401,"Current password is incorrect");
        if(body.currentPassword===body.newPassword)throw new ApiError(400,"Choose a different password");
        const salt=randomHex(16);const now=new Date().toISOString();
        await env.DB.prepare("UPDATE accounts SET password_salt=?,password_hash=?,must_change_password=0,updated_at=? WHERE id=?").bind(salt,await passwordHash(body.newPassword,salt),now,account.id).run();
        await env.DB.prepare("DELETE FROM account_sessions WHERE account_id=? AND token_hash<>?").bind(account.id,await sha256(token)).run();
        return reply({changed:true});
      }
      if (request.method === "POST" && url.pathname === "/auth/logout") {
        const token = accountToken(request); if (token) await env.DB.prepare("DELETE FROM account_sessions WHERE token_hash=?").bind(await sha256(token)).run();
        const result=reply({loggedOut:true});result.headers.append("set-cookie",`physica_session=; Path=/; HttpOnly${new URL(request.url).protocol==="https:"?"; Secure":""}; SameSite=Lax; Max-Age=0`);return result;
      }
      if (request.method === "POST" && url.pathname === "/admin/teachers") {
        const token = accountToken(request); const admin = token ? await accountForToken(env,token) : null;
        if (!admin || admin.role !== "admin") throw new ApiError(403,"Administrator authorization required");
        if(admin.mustChangePassword)throw new ApiError(403,"Change your temporary password before continuing");
        const body = await readJson(request, 2048); const email = validateEmail(body.email);
        const displayName = normalizeName(body.displayName,"displayName");
        if (typeof body.password !== "string" || body.password.length < 12 || body.password.length > 128) throw new ApiError(400,"Password must be 12–128 characters");
        const id=crypto.randomUUID(), salt=randomHex(16), now=new Date().toISOString();
        try { await env.DB.prepare("INSERT INTO accounts (id,email,display_name,role,password_salt,password_hash,created_at,updated_at,must_change_password) VALUES (?,?,?,'teacher',?,?,?, ?,1)")
          .bind(id,email,displayName,salt,await passwordHash(body.password,salt),now,now).run(); }
        catch { throw new ApiError(409,"An account with this email already exists"); }
        return reply({id,email,displayName,role:"teacher"},201);
      }
      const teacherAccountAction=url.pathname.match(/^\/admin\/teachers\/([0-9a-f-]{36})\/(disable|enable|reset-password)$/i);
      if(request.method==="POST"&&teacherAccountAction){
        const credential=accountToken(request);const admin=credential?await accountForToken(env,credential):null;
        if(!admin||admin.role!=="admin"||admin.mustChangePassword)throw new ApiError(403,"Administrator authorization required");
        const teacherId=teacherAccountAction[1],action=teacherAccountAction[2].toLowerCase();
        const teacher=await env.DB.prepare("SELECT id,status FROM accounts WHERE id=? AND role='teacher'").bind(teacherId).first<{id:string;status:string}>();
        if(!teacher)throw new ApiError(404,"Teacher account not found");
        if(action==="reset-password"){
          if(teacher.status!=="active")throw new ApiError(409,"Enable the account before resetting its password");
          const temporaryPassword=randomHex(16),salt=randomHex(16),now=new Date().toISOString();
          await env.DB.prepare("UPDATE accounts SET password_salt=?,password_hash=?,must_change_password=1,updated_at=? WHERE id=?").bind(salt,await passwordHash(temporaryPassword,salt),now,teacher.id).run();
          await env.DB.prepare("DELETE FROM account_sessions WHERE account_id=?").bind(teacher.id).run();
          return reply({reset:true,temporaryPassword});
        }
        if(action==="disable"){
          const now=new Date().toISOString();
          await env.DB.prepare("UPDATE accounts SET status='disabled',updated_at=? WHERE id=?").bind(now,teacher.id).run();
          await env.DB.prepare("DELETE FROM account_sessions WHERE account_id=?").bind(teacher.id).run();
          const activeRooms=await env.DB.prepare(`UPDATE rooms SET status='closed',closed_at=?,updated_at=?,teacher_token_hash=NULL
            WHERE teacher_account_id=? AND status='active' RETURNING code`).bind(now,now,teacher.id).all<{code:string}>();
          for(const active of activeRooms.results){await env.ROOM_HUB.get(env.ROOM_HUB.idFromName(active.code)).fetch("https://room.internal/close",{method:"POST"});}
          return reply({id:teacher.id,status:"disabled",closedRooms:activeRooms.results.length});
        }
        await env.DB.prepare("UPDATE accounts SET status='active',updated_at=? WHERE id=?").bind(new Date().toISOString(),teacher.id).run();
        return reply({id:teacher.id,status:"active"});
      }
      if (request.method === "GET" && url.pathname === "/admin/teachers") {
        const token = accountToken(request); const admin = token ? await accountForToken(env,token) : null;
        if (!admin || admin.role !== "admin") throw new ApiError(403,"Administrator authorization required");
        if(admin.mustChangePassword)throw new ApiError(403,"Change your temporary password before continuing");
        const teachers = await env.DB.prepare("SELECT id,email,display_name AS displayName,status,created_at AS createdAt FROM accounts WHERE role='teacher' ORDER BY created_at DESC LIMIT 200").all();
        return reply({teachers:teachers.results});
      }

      if (url.pathname === "/ws" && request.method === "GET") {
        if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") throw new ApiError(400, "WebSocket upgrade required");
        const ticket = url.searchParams.get("ticket") || "";
        if (!/^[a-f0-9]{64}$/i.test(ticket)) throw new ApiError(401, "A valid one-time WebSocket ticket is required");
        const ticketHash = await sha256(ticket);
        const now = new Date().toISOString();
        const consumed = await env.DB.prepare(`UPDATE websocket_tickets SET used_at = ?
          WHERE id = ? AND used_at IS NULL AND expires_at > ?
          RETURNING room_code AS roomCode, participant_id AS participantId, role`)
          .bind(now, ticketHash, now).first<{ roomCode: string; participantId: string | null; role: Role }>();
        if (!consumed) throw new ApiError(401, "WebSocket ticket expired or already used");
        const activeRoom = await env.DB.prepare("SELECT code, lab_id AS labId FROM rooms WHERE code = ? AND status = 'active' AND expires_at > ?")
          .bind(consumed.roomCode, now).first<{ code: string; labId: string }>();
        if (!activeRoom) throw new ApiError(410, "Room is closed or expired");
        const headers = new Headers(request.headers);
        headers.set("x-physica-role", consumed.role);
        headers.set("x-physica-participant", consumed.participantId || "");
        headers.set("x-physica-lab", activeRoom.labId);
        const forwarded = new Request(request, { headers });
        return env.ROOM_HUB.get(env.ROOM_HUB.idFromName(consumed.roomCode)).fetch(forwarded);
      }

      if (request.method === "POST" && url.pathname === "/rooms") {
        const limit = await env.ROOM_CREATE_LIMITER.limit({ key: clientKey(request) });
        if (!limit.success) throw new ApiError(429, "Too many room creation requests; try again shortly");
        const body = await readJson(request);
        const title = normalizeName(body.title ?? "Занятие по физике", "title", 120);
        const accountCredential=accountToken(request);const creator=accountCredential?await accountForToken(env,accountCredential):null;
        if(!creator||!(creator.role==="teacher"||creator.role==="admin"))throw new ApiError(401,"Sign in with a teacher account before creating a room");
        if(creator.mustChangePassword)throw new ApiError(403,"Change your temporary password before creating rooms");
        const teacherName = normalizeName(creator.displayName, "teacherName");
        const labId = typeof body.labId === "string" ? body.labId : "density";
        if (!["density", "pendulum", "ohm", "heat", "optics"].includes(labId)) throw new ApiError(400, "Unknown labId");
        const classId=body.classId===undefined||body.classId===null||body.classId===""?null:typeof body.classId==="string"?body.classId:null;
        if(body.classId!==undefined&&body.classId!==null&&body.classId!==""&&!classId)throw new ApiError(400,"Invalid class id");
        if(classId){const ownedClass=await env.DB.prepare("SELECT id FROM classes WHERE id=? AND teacher_account_id=?").bind(classId,creator.id).first();if(!ownedClass)throw new ApiError(403,"Class is not owned by this teacher");}
        const hours = Math.max(1, Math.min(12, Number(env.ROOM_TTL_HOURS) || 8));
        const teacherToken = randomHex();
        const teacherTokenHash = await sha256(teacherToken);
        const createdAt = new Date().toISOString();
        const expiresAt = new Date(Date.now() + hours * 60 * 60_000).toISOString();
        let createdCode: string | undefined;
        for (let attempt = 0; attempt < 8 && !createdCode; attempt++) {
          const candidate = roomCode();
          const result = await env.DB.prepare(`INSERT OR IGNORE INTO rooms
            (code, title, lab_id, teacher_name, teacher_token, teacher_token_hash, status, created_at, updated_at, expires_at, teacher_account_id, class_id)
            VALUES (?, ?, ?, ?, '', ?, 'active', ?, ?, ?, ?, ?)`)
            .bind(candidate, title, labId, teacherName, teacherTokenHash, createdAt, createdAt, expiresAt, creator.id, classId).run();
          if (result.meta.changes === 1) createdCode = candidate;
        }
        if (!createdCode) throw new ApiError(503, "Could not allocate a room code; please retry");
        await env.DB.prepare("INSERT INTO room_events (id, room_code, actor_role, event_type, payload) VALUES (?, ?, 'teacher', 'room.created', ?)")
          .bind(crypto.randomUUID(), createdCode, JSON.stringify({ labId, title })).run();
        return reply({ code: createdCode, title, labId, teacherToken, expiresAt }, 201);
      }

      const classStudentsMatch=url.pathname.match(/^\/teacher\/classes\/([0-9a-f-]{36})\/students$/i);
      const rotateStudentCodeMatch=url.pathname.match(/^\/teacher\/classes\/([0-9a-f-]{36})\/students\/([0-9a-f-]{36})\/rotate-code$/i);
      const removeStudentMatch=url.pathname.match(/^\/teacher\/classes\/([0-9a-f-]{36})\/students\/([0-9a-f-]{36})\/remove$/i);
      const removeClassMatch=url.pathname.match(/^\/teacher\/classes\/([0-9a-f-]{36})\/remove$/i);
      if(url.pathname==="/teacher/classes"&&(request.method==="GET"||request.method==="POST")){
        const credential=accountToken(request);const teacher=credential?await accountForToken(env,credential):null;
        if(!teacher||!(teacher.role==="teacher"||teacher.role==="admin"))throw new ApiError(401,"Teacher sign in required");
        if(teacher.mustChangePassword)throw new ApiError(403,"Change your temporary password before continuing");
        if(request.method==="POST"){
          const body=await readJson(request,2048);const name=normalizeName(body.name,"class name",80);
          const grade=body.grade===undefined||body.grade===null||body.grade===""?null:Number(body.grade);
          if(grade!==null&&(!Number.isInteger(grade)||grade<5||grade>11))throw new ApiError(400,"Grade must be between 5 and 11");
          const classCount=await env.DB.prepare("SELECT COUNT(*) AS count FROM classes WHERE teacher_account_id=?").bind(teacher.id).first<{count:number}>();
          if((classCount?.count??0)>=100)throw new ApiError(409,"This teacher account has reached the 100-class limit");
          const id=crypto.randomUUID(),now=new Date().toISOString();
          try{await env.DB.prepare("INSERT INTO classes (id,teacher_account_id,name,grade,created_at,updated_at) VALUES (?,?,?,?,?,?)").bind(id,teacher.id,name,grade,now,now).run();}
          catch{throw new ApiError(409,"A class with this name already exists in your account");}
          return reply({id,name,grade,students:[]},201);
        }
        const classes=await env.DB.prepare(`SELECT id,name,grade,created_at AS createdAt FROM classes WHERE teacher_account_id=? ORDER BY created_at DESC LIMIT 100`).bind(teacher.id).all<{id:string;name:string;grade:number|null;createdAt:string}>();
        const result=[];
        for(const classroom of classes.results){const students=await env.DB.prepare("SELECT id,display_name AS name,created_at AS createdAt FROM class_students WHERE class_id=? ORDER BY display_name COLLATE NOCASE LIMIT 500").bind(classroom.id).all();result.push({...classroom,students:students.results});}
        return reply({classes:result});
      }
      if(classStudentsMatch&&request.method==="POST"){
        const credential=accountToken(request);const teacher=credential?await accountForToken(env,credential):null;
        if(!teacher||!(teacher.role==="teacher"||teacher.role==="admin")||teacher.mustChangePassword)throw new ApiError(403,"Teacher account authorization required");
        const classId=classStudentsMatch[1];const owned=await env.DB.prepare("SELECT id FROM classes WHERE id=? AND teacher_account_id=?").bind(classId,teacher.id).first();
        if(!owned)throw new ApiError(404,"Class not found");
        const rosterCount=await env.DB.prepare("SELECT COUNT(*) AS count FROM class_students WHERE class_id=?").bind(classId).first<{count:number}>();
        if((rosterCount?.count??0)>=500)throw new ApiError(409,"A class can contain at most 500 roster entries");
        const body=await readJson(request,2048);const name=normalizeName(body.name,"student name",80);const id=crypto.randomUUID();const joinCode=randomHex(16);
        try{await env.DB.prepare("INSERT INTO class_students (id,class_id,display_name,created_at,join_code_hash) VALUES (?,?,?,?,?)").bind(id,classId,name,new Date().toISOString(),await sha256(joinCode)).run();}
        catch{throw new ApiError(409,"A student with this name is already in the class");}
        return reply({id,classId,name,joinCode},201);
      }
      if(rotateStudentCodeMatch&&request.method==="POST"){
        const credential=accountToken(request);const teacher=credential?await accountForToken(env,credential):null;
        if(!teacher||!(teacher.role==="teacher"||teacher.role==="admin")||teacher.mustChangePassword)throw new ApiError(403,"Teacher account authorization required");
        const classId=rotateStudentCodeMatch[1],studentId=rotateStudentCodeMatch[2],joinCode=randomHex(16);
        const updated=await env.DB.prepare(`UPDATE class_students SET join_code_hash=? WHERE id=? AND class_id=?
          AND class_id IN (SELECT id FROM classes WHERE teacher_account_id=?)`).bind(await sha256(joinCode),studentId,classId,teacher.id).run();
        if(!updated.meta.changes)throw new ApiError(404,"Student not found");
        return reply({joinCode});
      }
      if(removeStudentMatch&&request.method==="POST"){
        const credential=accountToken(request);const teacher=credential?await accountForToken(env,credential):null;
        if(!teacher||!(teacher.role==="teacher"||teacher.role==="admin")||teacher.mustChangePassword)throw new ApiError(403,"Teacher account authorization required");
        const removed=await env.DB.prepare("DELETE FROM class_students WHERE id=? AND class_id=? AND class_id IN (SELECT id FROM classes WHERE teacher_account_id=?)").bind(removeStudentMatch[2],removeStudentMatch[1],teacher.id).run();
        if(!removed.meta.changes)throw new ApiError(404,"Student not found");
        return reply({removed:true});
      }
      if(removeClassMatch&&request.method==="POST"){
        const credential=accountToken(request);const teacher=credential?await accountForToken(env,credential):null;
        if(!teacher||!(teacher.role==="teacher"||teacher.role==="admin")||teacher.mustChangePassword)throw new ApiError(403,"Teacher account authorization required");
        const classId=removeClassMatch[1];const removed=await env.DB.prepare("DELETE FROM classes WHERE id=? AND teacher_account_id=?").bind(classId,teacher.id).run();
        if(!removed.meta.changes)throw new ApiError(404,"Class not found");
        return reply({removed:true});
      }
      const assignmentsCollection=url.pathname.match(/^\/teacher\/classes\/([0-9a-f-]{36})\/assignments$/i);
      const teacherAssignment=url.pathname.match(/^\/teacher\/assignments\/([0-9a-f-]{36})$/i);
      const setAssignmentStatus=url.pathname.match(/^\/teacher\/assignments\/([0-9a-f-]{36})\/(close|reopen)$/i);
      const gradeAssignment=url.pathname.match(/^\/teacher\/assignments\/([0-9a-f-]{36})\/submissions\/([0-9a-f-]{36})\/grade$/i);
      if(assignmentsCollection&&(request.method==="GET"||request.method==="POST")){
        const credential=accountToken(request);const teacher=credential?await accountForToken(env,credential):null;
        if(!teacher||!(teacher.role==="teacher"||teacher.role==="admin")||teacher.mustChangePassword)throw new ApiError(401,"Teacher sign in required");
        const classId=assignmentsCollection[1];const classroom=await env.DB.prepare("SELECT id FROM classes WHERE id=? AND teacher_account_id=?").bind(classId,teacher.id).first();
        if(!classroom)throw new ApiError(404,"Class not found");
        if(request.method==="POST"){
          const body=await readJson(request,12*1024);const title=normalizeName(body.title,"assignment title",160);
          const labId=typeof body.labId==="string"?body.labId:"";if(!["density","oscillations","pendulum","ohm","heat","optics"].includes(labId))throw new ApiError(400,"Unknown practical work");
          const kind=body.kind==="practice"?"practice":body.kind==="lab"?"lab":null;if(!kind)throw new ApiError(400,"Assignment type must be practice or lab");
          const instructions=typeof body.instructions==="string"?body.instructions.trim():"";if(instructions.length>8000)throw new ApiError(400,"Instructions are too long");
          const dueAt=body.dueAt===undefined||body.dueAt===null||body.dueAt===""?null:typeof body.dueAt==="string"&&Number.isFinite(Date.parse(body.dueAt))?new Date(body.dueAt).toISOString():null;
          if(body.dueAt&&dueAt===null)throw new ApiError(400,"Invalid due date");
          const id=crypto.randomUUID(),now=new Date().toISOString();
          await env.DB.prepare("INSERT INTO assignments (id,class_id,teacher_account_id,lab_id,title,kind,instructions,due_at,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,'open',?,?)").bind(id,classId,teacher.id,labId,title,kind,instructions,dueAt,now,now).run();
          return reply({id,classId,labId,title,kind,instructions,dueAt,status:"open",createdAt:now,completedCount:0,studentCount:0},201);
        }
        const items=await env.DB.prepare(`SELECT a.id,a.class_id AS classId,a.lab_id AS labId,a.title,a.kind,a.instructions,a.due_at AS dueAt,a.status,a.created_at AS createdAt,
          (SELECT COUNT(*) FROM class_students s WHERE s.class_id=a.class_id) AS studentCount,
          (SELECT COUNT(*) FROM assignment_submissions x WHERE x.assignment_id=a.id) AS completedCount
          FROM assignments a WHERE a.class_id=? ORDER BY a.created_at DESC LIMIT 200`).bind(classId).all();
        return reply({assignments:items.results});
      }
      if(setAssignmentStatus&&request.method==="POST"){
        const credential=accountToken(request);const teacher=credential?await accountForToken(env,credential):null;
        if(!teacher||!(teacher.role==="teacher"||teacher.role==="admin")||teacher.mustChangePassword)throw new ApiError(403,"Teacher account authorization required");
        const status=setAssignmentStatus[2]==="close"?"closed":"open";const updated=await env.DB.prepare("UPDATE assignments SET status=?,updated_at=? WHERE id=? AND teacher_account_id=?").bind(status,new Date().toISOString(),setAssignmentStatus[1],teacher.id).run();
        if(!updated.meta.changes)throw new ApiError(404,"Assignment not found");return reply({status});
      }
      if(teacherAssignment&&request.method==="GET"){ 
        const credential=accountToken(request);const teacher=credential?await accountForToken(env,credential):null;
        if(!teacher||!(teacher.role==="teacher"||teacher.role==="admin")||teacher.mustChangePassword)throw new ApiError(401,"Teacher sign in required");
        const assignment=await env.DB.prepare(`SELECT a.id,a.class_id AS classId,c.name AS className,c.grade,a.lab_id AS labId,a.title,a.kind,a.instructions,a.due_at AS dueAt,a.status,a.created_at AS createdAt
          FROM assignments a JOIN classes c ON c.id=a.class_id WHERE a.id=? AND a.teacher_account_id=?`).bind(teacherAssignment[1],teacher.id).first<Record<string,unknown>>();
        if(!assignment)throw new ApiError(404,"Assignment not found");
        const students=await env.DB.prepare(`SELECT s.id AS studentId,s.display_name AS studentName,x.id AS submissionId,x.payload,x.submitted_at AS submittedAt,x.updated_at AS updatedAt,x.score,x.teacher_feedback AS teacherFeedback,x.graded_at AS gradedAt
          FROM class_students s LEFT JOIN assignment_submissions x ON x.class_student_id=s.id AND x.assignment_id=?
          WHERE s.class_id=? ORDER BY s.display_name COLLATE NOCASE`).bind(teacherAssignment[1],assignment.classId).all();
        return reply({assignment,students:students.results.map(row=>({...row,payload:row.payload?JSON.parse(String(row.payload)):null}))});
      }
      if(gradeAssignment&&request.method==="POST"){
        const credential=accountToken(request);const teacher=credential?await accountForToken(env,credential):null;
        if(!teacher||!(teacher.role==="teacher"||teacher.role==="admin")||teacher.mustChangePassword)throw new ApiError(403,"Teacher account authorization required");
        const body=await readJson(request,6*1024);const score=Number(body.score);if(!Number.isFinite(score)||score<0||score>10)throw new ApiError(400,"Score must be between 0 and 10");
        const feedback=typeof body.feedback==="string"?body.feedback.trim():"";if(feedback.length>4000)throw new ApiError(400,"Feedback is too long");
        const now=new Date().toISOString();const updated=await env.DB.prepare(`UPDATE assignment_submissions SET score=?,teacher_feedback=?,graded_at=?,graded_by=?
          WHERE id=? AND assignment_id=? AND assignment_id IN (SELECT id FROM assignments WHERE teacher_account_id=?)`).bind(score,feedback,now,teacher.id,gradeAssignment[2],gradeAssignment[1],teacher.id).run();
        if(!updated.meta.changes)throw new ApiError(404,"Submission not found");return reply({graded:true,score,feedback,gradedAt:now});
      }
      if(request.method==="GET"&&url.pathname==="/student/assignments"){
        const codeLimit=await env.ACCOUNT_LOGIN_LIMITER.limit({key:`student-code:${clientKey(request)}`});if(!codeLimit.success)throw new ApiError(429,"Too many code attempts; try again later");
        const credential=studentCode(request);if(!credential)throw new ApiError(401,"Student class code required");
        const student=await env.DB.prepare(`SELECT s.id,s.class_id AS classId,s.display_name AS name,c.name AS className,c.grade FROM class_students s JOIN classes c ON c.id=s.class_id
          WHERE s.join_code_hash=?`).bind(await sha256(credential)).first<{id:string;classId:string;name:string;className:string;grade:number|null}>();
        if(!student)throw new ApiError(401,"Student class code is invalid or was rotated");
        const items=await env.DB.prepare(`SELECT a.id,a.lab_id AS labId,a.title,a.kind,a.instructions,a.due_at AS dueAt,a.status,a.created_at AS createdAt,
          x.id AS submissionId,x.payload,x.submitted_at AS submittedAt,x.score,x.teacher_feedback AS teacherFeedback,x.graded_at AS gradedAt
          FROM assignments a LEFT JOIN assignment_submissions x ON x.assignment_id=a.id AND x.class_student_id=?
          WHERE a.class_id=? ORDER BY a.created_at DESC LIMIT 200`).bind(student.id,student.classId).all();
        return reply({student:{id:student.id,name:student.name,className:student.className,grade:student.grade},assignments:items.results.map(row=>({...row,payload:row.payload?JSON.parse(String(row.payload)):null}))});
      }
      const studentSubmission=url.pathname.match(/^\/student\/assignments\/([0-9a-f-]{36})\/submission$/i);
      if(request.method==="POST"&&studentSubmission){
        const codeLimit=await env.ACCOUNT_LOGIN_LIMITER.limit({key:`student-code:${clientKey(request)}`});if(!codeLimit.success)throw new ApiError(429,"Too many code attempts; try again later");
        const credential=studentCode(request);if(!credential)throw new ApiError(401,"Student class code required");
        const student=await env.DB.prepare("SELECT id,class_id AS classId FROM class_students WHERE join_code_hash=?").bind(await sha256(credential)).first<{id:string;classId:string}>();
        if(!student)throw new ApiError(401,"Student class code is invalid or was rotated");
        const assignment=await env.DB.prepare("SELECT id,status,due_at AS dueAt FROM assignments WHERE id=? AND class_id=?").bind(studentSubmission[1],student.classId).first<{id:string;status:string;dueAt:string|null}>();
        if(!assignment)throw new ApiError(404,"Assignment not found for this student");if(assignment.status!=="open")throw new ApiError(409,"Assignment is closed");
        const now=new Date().toISOString();const body=await readJson(request,20*1024);const payload=parseJsonObject(body.payload,16*1024);
        const prior=await env.DB.prepare("SELECT id FROM assignment_submissions WHERE assignment_id=? AND class_student_id=?").bind(assignment.id,student.id).first<{id:string}>();
        if(prior){await env.DB.prepare("UPDATE assignment_submissions SET payload=?,updated_at=?,score=NULL,teacher_feedback='',graded_at=NULL,graded_by=NULL WHERE id=?").bind(JSON.stringify(payload),now,prior.id).run();return reply({id:prior.id,submitted:true,updatedAt:now});}
        const id=crypto.randomUUID();await env.DB.prepare("INSERT INTO assignment_submissions (id,assignment_id,class_student_id,payload,submitted_at,updated_at) VALUES (?,?,?,?,?,?)").bind(id,assignment.id,student.id,JSON.stringify(payload),now,now).run();
        return reply({id,submitted:true,submittedAt:now},201);
      }
      if (request.method === "GET" && url.pathname === "/teacher/dashboard") {
        const credential=accountToken(request);const teacher=credential?await accountForToken(env,credential):null;
        if(!teacher||!(teacher.role==="teacher"||teacher.role==="admin"))throw new ApiError(401,"Teacher sign in required");
        if(teacher.mustChangePassword)throw new ApiError(403,"Change your temporary password before continuing");
        const rooms=await env.DB.prepare(`SELECT r.code,r.title,r.lab_id AS labId,r.status,r.created_at AS createdAt,r.expires_at AS expiresAt,
          r.participant_count AS participantCount,(SELECT COUNT(*) FROM lab_results lr WHERE lr.room_code=r.code) AS resultCount
          FROM rooms r WHERE r.teacher_account_id=? ORDER BY r.created_at DESC LIMIT 100`).bind(teacher.id).all();
        const totals=await env.DB.prepare(`SELECT COUNT(*) AS roomCount,COALESCE(SUM(participant_count),0) AS activeParticipants,
          (SELECT COUNT(*) FROM lab_results lr JOIN rooms rr ON rr.code=lr.room_code WHERE rr.teacher_account_id=?) AS resultCount,
          (SELECT COUNT(*) FROM classes WHERE teacher_account_id=?) AS classCount
          FROM rooms WHERE teacher_account_id=? AND status='active'`).bind(teacher.id,teacher.id,teacher.id).first();
        return reply({account:teacher,totals,rooms:rooms.results});
      }

      const roomMatch = url.pathname.match(/^\/rooms\/([A-HJ-NP-Z2-9]{6})$/i);
      const joinMatch = url.pathname.match(/^\/rooms\/([A-HJ-NP-Z2-9]{6})\/join$/i);
      const ticketMatch = url.pathname.match(/^\/rooms\/([A-HJ-NP-Z2-9]{6})\/ws-ticket$/i);
      const closeMatch = url.pathname.match(/^\/rooms\/([A-HJ-NP-Z2-9]{6})\/close$/i);
      const myResultsMatch=url.pathname.match(/^\/rooms\/([A-HJ-NP-Z2-9]{6})\/my-results$/i);
      const resultsMatch = url.pathname.match(/^\/rooms\/([A-HJ-NP-Z2-9]{6})\/results$/i);
      const scoreMatch = url.pathname.match(/^\/rooms\/([A-HJ-NP-Z2-9]{6})\/results\/([0-9a-f-]{36})\/score$/i);
      const leaveMatch = url.pathname.match(/^\/rooms\/([A-HJ-NP-Z2-9]{6})\/leave$/i);

      if (request.method === "GET" && roomMatch) {
        const code = roomMatch[1].toUpperCase();
        const room = await env.DB.prepare(`SELECT code, title, lab_id AS labId, class_id AS classId, status, participant_count AS participantCount,
          created_at AS createdAt, expires_at AS expiresAt FROM rooms WHERE code = ?`).bind(code).first<Record<string, unknown>>();
        if (!room) throw new ApiError(404, "Room not found");
        const suppliedToken = bearer(request);
        if (suppliedToken && await isTeacher(env, code, suppliedToken)) {
          const participants = await env.DB.prepare(`SELECT id, display_name AS name, class_student_id AS classStudentId, joined_at AS joinedAt,
            status, last_seen_at AS lastSeenAt FROM participants WHERE room_code = ? ORDER BY joined_at`).bind(code).all();
          return reply({ ...room, participants: participants.results });
        }
        return reply(room);
      }

      if (request.method === "POST" && joinMatch) {
        const code = joinMatch[1].toUpperCase();
        const limit = await env.ROOM_JOIN_LIMITER.limit({ key: `${code}:${clientKey(request)}` });
        if (!limit.success) throw new ApiError(429, "Too many join requests for this room; try again shortly");
        const room = await activeRoom(env, code);
        const body = await readJson(request);
        let name = normalizeName(body.name, "name");
        const hasResumeToken = body.resumeToken !== undefined;
        const providedToken = typeof body.resumeToken === "string" && /^[a-f0-9]{64}$/i.test(body.resumeToken) ? body.resumeToken : null;
        const now = new Date().toISOString();
        let rosterStudent:{id:string;displayName:string}|null=null;
        if(body.classStudentCode!==undefined){
          if(typeof body.classStudentCode!=="string"||! /^(?:[a-f0-9]{12}|[a-f0-9]{32})$/i.test(body.classStudentCode)||!room.classId)throw new ApiError(400,"Invalid class join code");
          rosterStudent=await env.DB.prepare("SELECT id,display_name AS displayName FROM class_students WHERE class_id=? AND join_code_hash=?").bind(room.classId,await sha256(body.classStudentCode.toLowerCase())).first<{id:string;displayName:string}>();
          if(!rosterStudent)throw new ApiError(403,"Class join code is invalid");
          if(name.toLowerCase()!==rosterStudent.displayName.toLowerCase())throw new ApiError(403,"Name does not match the class entry");
          name=rosterStudent.displayName;
        }
        if (hasResumeToken) {
          if (!providedToken) throw new ApiError(401, "Invalid resume token");
          const hash = await sha256(providedToken);
          const existing = await env.DB.prepare(`SELECT id, class_student_id AS classStudentId, display_name AS displayName FROM participants WHERE room_code = ? AND resume_token_hash = ? AND status = 'active'`)
            .bind(code, hash).first<{ id: string; classStudentId:string|null; displayName:string }>();
          if (!existing) throw new ApiError(401, "Resume token is invalid or the session has ended");
          if(existing.classStudentId&&rosterStudent&&existing.classStudentId!==rosterStudent.id)throw new ApiError(403,"This session is already linked to another roster entry");
          if(existing.classStudentId&&!rosterStudent)name=existing.displayName;
          await env.DB.prepare("UPDATE participants SET display_name = ?, last_seen_at = ?, class_student_id=COALESCE(?,class_student_id) WHERE id = ?").bind(name, now, rosterStudent?.id??null, existing.id).run();
          return reply({ id: existing.id, roomCode: code, name, resumeToken: providedToken, classStudentId:rosterStudent?.id??existing.classStudentId, resumed: true }, 200);
        }
        const reserved = await env.DB.prepare(`UPDATE rooms SET participant_count = participant_count + 1, updated_at = ?
          WHERE code = ? AND status = 'active' AND expires_at > ? AND participant_count < 100 RETURNING code`)
          .bind(now, code, now).first<{ code: string }>();
        if (!reserved) throw new ApiError(409, "This room has reached its participant limit or is no longer available");
        const resumeToken = randomHex();
        const id = crypto.randomUUID();
        try {
          await env.DB.batch([
            env.DB.prepare(`INSERT INTO participants
              (id, room_code, display_name, resume_token, resume_token_hash, joined_at, last_seen_at, status, class_student_id)
              VALUES (?, ?, ?, '', ?, ?, ?, 'active', ?)`)
              .bind(id, code, name, await sha256(resumeToken), now, now, rosterStudent?.id??null),
            env.DB.prepare("INSERT INTO room_events (id, room_code, actor_role, actor_id, event_type, payload) VALUES (?, ?, 'student', ?, 'participant.joined', ?)")
              .bind(crypto.randomUUID(), code, id, JSON.stringify({ name })),
          ]);
        } catch (error) {
          await env.DB.prepare("UPDATE rooms SET participant_count = MAX(0, participant_count - 1) WHERE code = ?").bind(code).run();
          throw error;
        }
        return reply({ id, roomCode: code, name, resumeToken, classStudentId:rosterStudent?.id??null, resumed: false, room: { title: room.title, labId: room.labId } }, 201);
      }

      if (request.method === "POST" && ticketMatch) {
        const code = ticketMatch[1].toUpperCase();
        await activeRoom(env, code);
        const credential = bearer(request);
        if (!credential) throw new ApiError(401, "Bearer session token required");
        const role = await identifyRole(env, code, credential);
        if (!role) throw new ApiError(403, "Invalid room credential");
        const ticket = randomHex();
        const now = new Date().toISOString();
        const expiresAt = isoAfter(1);
        await env.DB.prepare(`INSERT INTO websocket_tickets (id, room_code, participant_id, role, expires_at)
          VALUES (?, ?, ?, ?, ?)`)
          .bind(await sha256(ticket), code, role.role === "student" ? role.participantId : null, role.role, expiresAt).run();
        return reply({ ticket, expiresAt, websocket: `/ws?ticket=${ticket}` }, 201);
      }

      if (request.method === "POST" && closeMatch) {
        const code = closeMatch[1].toUpperCase();
        const credential = bearer(request);
        if (!credential || !(await isTeacher(env, code, credential))) throw new ApiError(403, "Teacher authorization required");
        const now = new Date().toISOString();
        const changed = await env.DB.prepare(`UPDATE rooms SET status = 'closed', closed_at = ?, updated_at = ?
          WHERE code = ? AND status = 'active'`).bind(now, now, code).run();
        if (!changed.meta.changes) throw new ApiError(404, "Active room not found");
        await env.DB.prepare("INSERT INTO room_events (id, room_code, actor_role, event_type) VALUES (?, ?, 'teacher', 'room.closed')")
          .bind(crypto.randomUUID(), code).run();
        await env.ROOM_HUB.get(env.ROOM_HUB.idFromName(code)).fetch("https://room.internal/close", { method: "POST" });
        return reply({ code, status: "closed", closedAt: now });
      }

      if(request.method==="GET"&&myResultsMatch){
        const code=myResultsMatch[1].toUpperCase();
        const credential=bearer(request);if(!credential)throw new ApiError(401,"Student session token required");
        const participant=await env.DB.prepare("SELECT id FROM participants WHERE room_code=? AND resume_token_hash=?").bind(code,await sha256(credential)).first<{id:string}>();
        if(!participant)throw new ApiError(403,"This student session cannot access the room history");
        const results=await env.DB.prepare(`SELECT id,lab_id AS labId,payload,score,submitted_at AS submittedAt FROM lab_results
          WHERE room_code=? AND participant_id=? ORDER BY submitted_at DESC LIMIT 50`).bind(code,participant.id).all();
        return reply({results:results.results.map(row=>({...row,payload:JSON.parse(String(row.payload))}))});
      }

      if (request.method === "GET" && resultsMatch) {
        const code = resultsMatch[1].toUpperCase();
        const credential = bearer(request);
        if (!credential || !(await isTeacher(env, code, credential))) throw new ApiError(403, "Teacher authorization required");
        const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit")) || 50));
        const before = url.searchParams.get("before");
        const query = before
          ? `SELECT r.id, r.participant_id AS participantId, p.display_name AS studentName, r.lab_id AS labId, r.payload, r.score, r.submitted_at AS submittedAt FROM lab_results r LEFT JOIN participants p ON p.id = r.participant_id WHERE r.room_code = ? AND r.submitted_at < ? ORDER BY r.submitted_at DESC LIMIT ?`
          : `SELECT r.id, r.participant_id AS participantId, p.display_name AS studentName, r.lab_id AS labId, r.payload, r.score, r.submitted_at AS submittedAt FROM lab_results r LEFT JOIN participants p ON p.id = r.participant_id WHERE r.room_code = ? ORDER BY r.submitted_at DESC LIMIT ?`;
        const results = before
          ? await env.DB.prepare(query).bind(code, before, limit).all()
          : await env.DB.prepare(query).bind(code, limit).all();
        return reply({ results: results.results.map(row => ({ ...row, payload: JSON.parse(String(row.payload)) })), limit });
      }

      if (request.method === "POST" && leaveMatch) {
        const code = leaveMatch[1].toUpperCase();
        const credential = bearer(request);
        if (!credential) throw new ApiError(401, "Student session token required");
        const role = await identifyRole(env, code, credential);
        if (!role || role.role !== "student") throw new ApiError(403, "Active student session required");
        const now = new Date().toISOString();
        const changed = await env.DB.prepare("UPDATE participants SET status = 'left', last_seen_at = ? WHERE id = ? AND status = 'active'")
          .bind(now, role.participantId).run();
        if (changed.meta.changes) {
          await env.DB.prepare("UPDATE rooms SET participant_count = MAX(0, participant_count - 1), updated_at = ? WHERE code = ?")
            .bind(now, code).run();
          await env.DB.prepare("INSERT INTO room_events (id, room_code, actor_role, actor_id, event_type) VALUES (?, ?, 'student', ?, 'participant.left')")
            .bind(crypto.randomUUID(), code, role.participantId).run();
        }
        return reply({ left: true });
      }

      if (request.method === "POST" && scoreMatch) {
        const code = scoreMatch[1].toUpperCase();
        const credential = bearer(request);
        if (!credential || !(await isTeacher(env, code, credential))) throw new ApiError(403, "Teacher authorization required");
        const body = await readJson(request, 2 * 1024);
        const score = Number(body.score);
        if (!Number.isFinite(score) || score < 0 || score > 100) throw new ApiError(400, "score must be between 0 and 100");
        const updated = await env.DB.prepare("UPDATE lab_results SET score = ? WHERE id = ? AND room_code = ?")
          .bind(score, scoreMatch[2], code).run();
        if (!updated.meta.changes) throw new ApiError(404, "Lab result not found");
        await env.DB.prepare("INSERT INTO room_events (id, room_code, actor_role, event_type, payload) VALUES (?, ?, 'teacher', 'result.scored', ?)")
          .bind(crypto.randomUUID(), code, JSON.stringify({ resultId: scoreMatch[2], score })).run();
        return reply({ resultId: scoreMatch[2], score });
      }

      if (request.method === "POST" && resultsMatch) {
        const code = resultsMatch[1].toUpperCase();
        const room = await activeRoom(env, code);
        const credential = bearer(request);
        if (!credential) throw new ApiError(401, "Student session token required");
        const role = await identifyRole(env, code, credential);
        if (!role || role.role !== "student") throw new ApiError(403, "Active student session required");
        const body = await readJson(request, 12 * 1024);
        const labId = typeof body.labId === "string" ? body.labId : "density";
        if (!["density", "pendulum", "ohm", "heat", "optics"].includes(labId)) throw new ApiError(400, "Unknown labId");
        if(labId!==room.labId)throw new ApiError(400,"Submitted lab does not match the room assignment");
        const payload = parseJsonObject(body.payload, 10 * 1024);
        if (body.score !== undefined && body.score !== null) throw new ApiError(400, "Scores are assigned by the teacher after review");
        const id = crypto.randomUUID();
        await env.DB.prepare("INSERT INTO lab_results (id, room_code, participant_id, lab_id, payload, score) VALUES (?, ?, ?, ?, ?, ?)")
          .bind(id, code, role.participantId, labId, JSON.stringify(payload), null).run();
        return reply({ id, submitted: true }, 201);
      }

      throw new ApiError(404, "Not found");
    } catch (error) {
      if (error instanceof ApiError) return reply({ error: error.message, requestId }, error.status);
      console.error(JSON.stringify({ requestId, message: error instanceof Error ? error.message : "Unknown error" }));
      return reply({ error: "Internal server error", requestId }, 500);
    }
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil((async () => {
      const now = new Date().toISOString();
      const expired = await env.DB.prepare("SELECT code FROM rooms WHERE status = 'active' AND expires_at <= ? LIMIT 500").bind(now).all<{ code: string }>();
      await env.DB.batch([
        env.DB.prepare(`UPDATE rooms SET status = 'closed', closed_at = ?, updated_at = ?
          WHERE status = 'active' AND expires_at <= ?`).bind(now, now, now),
        env.DB.prepare("DELETE FROM websocket_tickets WHERE expires_at <= ? OR used_at IS NOT NULL").bind(now),
        env.DB.prepare(`DELETE FROM rooms WHERE status = 'closed' AND closed_at <= ?`)
          .bind(new Date(Date.now() - 90 * 24 * 60 * 60_000).toISOString()),
      ]);
      await Promise.all(expired.results.map(room => env.ROOM_HUB.get(env.ROOM_HUB.idFromName(room.code)).fetch("https://room.internal/close", { method: "POST" })));
    })());
  },
};

async function activeRoom(env: Env, code: string): Promise<{ title: string; labId: string; classId:string|null }> {
  const now = new Date().toISOString();
  const room = await env.DB.prepare(`SELECT title, lab_id AS labId, class_id AS classId FROM rooms
    WHERE code = ? AND status = 'active' AND expires_at > ?`).bind(code, now).first<{ title: string; labId: string; classId:string|null }>();
  if (!room) throw new ApiError(404, "Room is unavailable, closed, or expired");
  return room;
}
async function identifyRole(env: Env, code: string, credential: string): Promise<{ role: "teacher" } | { role: "student"; participantId: string } | null> {
  const hash = await sha256(credential);
  if (await env.DB.prepare("SELECT code FROM rooms WHERE code = ? AND teacher_token_hash = ? AND status = 'active'").bind(code, hash).first()) return { role: "teacher" };
  const participant = await env.DB.prepare(`SELECT id FROM participants WHERE room_code = ? AND resume_token_hash = ? AND status = 'active'`)
    .bind(code, hash).first<{ id: string }>();
  return participant ? { role: "student", participantId: participant.id } : null;
}
async function isTeacher(env: Env, code: string, credential: string): Promise<boolean> {
  const hash = await sha256(credential);
  return Boolean(await env.DB.prepare("SELECT code FROM rooms WHERE code = ? AND teacher_token_hash = ?")
    .bind(code, hash).first());
}

export { RoomHub } from "./room-hub";
