interface HubEnv { DB: D1Database }
type Role = "teacher" | "student";
interface SocketIdentity { role: Role; participantId: string | null }
interface LabState {
  revision: number;
  labId: string;
  values: Record<string, unknown>;
  updatedAt: string;
  updatedBy: { role: Role; participantId: string | null } | null;
}
interface ClientMessage {
  type?: string;
  labId?: string;
  values?: Record<string, unknown>;
  baseRevision?: number;
}

const MAX_MESSAGE_BYTES = 16 * 1024;
const MAX_STATE_BYTES = 32 * 1024;
const ALLOWED_LABS = new Set(["density", "pendulum", "ohm", "heat", "optics"]);
const DENSITY_KEYS = new Set(["mass", "vol", "matIdx", "stage", "rows", "conclusion"]);

function validJsonValue(value: unknown, depth = 0): boolean {
  if (depth > 5) return false;
  if (value === null || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "string") return value.length <= 256;
  if (Array.isArray(value)) return value.length <= 100 && value.every(item => validJsonValue(item, depth + 1));
  if (!value || typeof value !== "object") return false;
  const entries = Object.entries(value as Record<string, unknown>);
  return entries.length <= 64 && entries.every(([key, item]) =>
    key.length <= 80 && !["__proto__", "constructor", "prototype"].includes(key) && validJsonValue(item, depth + 1));
}

function validDensityPatch(values: Record<string, unknown>): boolean {
  if (Object.keys(values).some(key => !DENSITY_KEYS.has(key))) return false;
  if ("mass" in values && (typeof values.mass !== "number" || !Number.isInteger(values.mass) || values.mass < 50 || values.mass > 1000)) return false;
  if ("vol" in values && (typeof values.vol !== "number" || !Number.isInteger(values.vol) || values.vol < 20 || values.vol > 300)) return false;
  if ("matIdx" in values && (typeof values.matIdx !== "number" || !Number.isInteger(values.matIdx) || values.matIdx < 0 || values.matIdx > 4)) return false;
  if ("stage" in values && (typeof values.stage !== "number" || !Number.isInteger(values.stage) || values.stage < 0 || values.stage > 4)) return false;
  if ("conclusion" in values && (typeof values.conclusion !== "string" || values.conclusion.length > 250)) return false;
  if ("rows" in values) {
    if (!Array.isArray(values.rows) || values.rows.length > 100) return false;
    for (const row of values.rows) {
      if (!row || typeof row !== "object" || Array.isArray(row)) return false;
      const { m, v, rho } = row as Record<string, unknown>;
      if (typeof m !== "number" || !Number.isInteger(m) || m < 50 || m > 1000) return false;
      if (typeof v !== "number" || !Number.isInteger(v) || v < 20 || v > 300) return false;
      if (typeof rho !== "number" || !Number.isFinite(rho) || rho < 0 || rho > 50_000) return false;
      const expectedDensity = Math.round((m / v) * 1000);
      if (Math.abs(rho - expectedDensity) > 1) return false;
    }
  }
  return true;
}

export class RoomHub {
  private state: LabState = {
    revision: 0, labId: "density", values: {},
    updatedAt: new Date(0).toISOString(), updatedBy: null,
  };
  private messageWindows = new Map<WebSocket, { since: number; count: number }>();

  constructor(private readonly ctx: DurableObjectState, _env: HubEnv) {
    this.ctx.blockConcurrencyWhile(async () => {
      this.state = await this.ctx.storage.get<LabState>("state") ?? this.state;
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/close") {
      const event = JSON.stringify({ type: "room.closed" });
      for (const socket of this.ctx.getWebSockets()) {
        try { socket.send(event); socket.close(1000, "Room closed by teacher"); } catch { /* socket already gone */ }
      }
      this.messageWindows.clear();
      await this.ctx.storage.deleteAll();
      return new Response(null, { status: 204 });
    }
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
      return Response.json({ error: "WebSocket upgrade required" }, { status: 426 });
    }
    const role = request.headers.get("x-physica-role");
    const participantId = request.headers.get("x-physica-participant") || null;
    const roomLab = request.headers.get("x-physica-lab") || "density";
    if ((role !== "teacher" && role !== "student") || (role === "student" && !participantId)) {
      return Response.json({ error: "Authenticated room role required" }, { status: 401 });
    }
    if (!ALLOWED_LABS.has(roomLab)) return Response.json({ error: "Unsupported room lab" }, { status: 400 });
    if (this.state.revision === 0 && Object.keys(this.state.values).length === 0) this.state.labId = roomLab;
    else if (this.state.labId !== roomLab) return Response.json({ error: "Room lab does not match live state" }, { status: 409 });

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ role, participantId } satisfies SocketIdentity);
    server.send(JSON.stringify({ type: "state", state: this.state }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const identity = socket.deserializeAttachment() as SocketIdentity | null;
    if (!identity || (identity.role !== "teacher" && identity.role !== "student")) {
      socket.close(1008, "Missing room authorization");
      return;
    }
    const now = Date.now();
    const window = this.messageWindows.get(socket);
    if (!window || now - window.since >= 1000) this.messageWindows.set(socket, { since: now, count: 1 });
    else if (++window.count > 25) {
      socket.send(JSON.stringify({ type: "error", code: "rate_limited", message: "Too many updates" }));
      socket.close(1008, "Rate limit exceeded");
      return;
    }

    const text = typeof message === "string" ? message : new TextDecoder().decode(message);
    if (new TextEncoder().encode(text).byteLength > MAX_MESSAGE_BYTES) {
      socket.send(JSON.stringify({ type: "error", code: "message_too_large" }));
      return;
    }
    let incoming: ClientMessage;
    try { incoming = JSON.parse(text) as ClientMessage; }
    catch { socket.send(JSON.stringify({ type: "error", code: "invalid_json" })); return; }
    if (!incoming || incoming.type !== "update" || !incoming.values || typeof incoming.values !== "object" || Array.isArray(incoming.values)) {
      socket.send(JSON.stringify({ type: "error", code: "invalid_message", message: "Expected update with a values object" }));
      return;
    }
    if (incoming.labId !== undefined && (typeof incoming.labId !== "string" || !ALLOWED_LABS.has(incoming.labId) || incoming.labId !== this.state.labId)) {
      socket.send(JSON.stringify({ type: "error", code: "invalid_lab", message: "Lab id is fixed by the room" }));
      return;
    }
    if (!validJsonValue(incoming.values)) {
      socket.send(JSON.stringify({ type: "error", code: "invalid_values" }));
      return;
    }
    const labId = incoming.labId || this.state.labId;
    if (labId === "density" && !validDensityPatch(incoming.values)) {
      socket.send(JSON.stringify({ type: "error", code: "invalid_density_state", message: "Values are outside the density lab's physical limits" }));
      return;
    }
    if (incoming.baseRevision !== undefined && incoming.baseRevision !== this.state.revision) {
      socket.send(JSON.stringify({ type: "conflict", state: this.state }));
      return;
    }

    const next: LabState = {
      revision: this.state.revision + 1,
      labId,
      values: { ...this.state.values, ...incoming.values },
      updatedAt: new Date().toISOString(),
      updatedBy: { role: identity.role, participantId: identity.participantId },
    };
    if (new TextEncoder().encode(JSON.stringify(next)).byteLength > MAX_STATE_BYTES) {
      socket.send(JSON.stringify({ type: "error", code: "state_too_large" }));
      return;
    }
    await this.ctx.storage.put("state", next);
    this.state = next;
    const event = JSON.stringify({ type: "state", state: next });
    for (const peer of this.ctx.getWebSockets()) {
      try { peer.send(event); } catch { /* close handler removes stale peers */ }
    }
  }

  webSocketClose(socket: WebSocket): void {
    this.messageWindows.delete(socket);
  }
  webSocketError(socket: WebSocket): void {
    this.messageWindows.delete(socket);
  }
}
