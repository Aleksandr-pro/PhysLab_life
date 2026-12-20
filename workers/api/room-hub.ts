import { DurableObject } from "cloudflare:workers";

interface State { revision: number; labId: string; values: Record<string, unknown>; updatedAt: string }

/** One authoritative room state per room code. Clients send JSON patches; the object
 * serializes writes and broadcasts the committed revision to every connected peer. */
export class RoomHub extends DurableObject {
  private sockets = new Set<WebSocket>();
  private current: State = { revision: 0, labId: "density", values: {}, updatedAt: new Date(0).toISOString() };

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as any);
    this.ctx.blockConcurrencyWhile(async () => {
      this.current = await this.ctx.storage.get<State>("state") ?? this.current;
      for (const socket of this.ctx.getWebSockets()) this.sockets.add(socket);
    });
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return Response.json(this.current);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server);
    this.sockets.add(server);
    server.send(JSON.stringify({ type: "state", state: this.current }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    let incoming: { type?: string; labId?: string; values?: Record<string, unknown> };
    try { incoming = JSON.parse(typeof message === "string" ? message : new TextDecoder().decode(message)); }
    catch { socket.send(JSON.stringify({ type: "error", message: "Invalid JSON" })); return; }
    if (incoming.type !== "update" || !incoming.values || typeof incoming.values !== "object" || Array.isArray(incoming.values)) {
      socket.send(JSON.stringify({ type: "error", message: "Expected an update with values object" })); return;
    }
    this.current = { revision: this.current.revision + 1, labId: (incoming.labId || this.current.labId).slice(0, 50), values: { ...this.current.values, ...incoming.values }, updatedAt: new Date().toISOString() };
    await this.ctx.storage.put("state", this.current);
    const event = JSON.stringify({ type: "state", state: this.current });
    for (const peer of this.sockets) {
      try { peer.send(event); } catch { this.sockets.delete(peer); }
    }
  }

  webSocketClose(socket: WebSocket): void { this.sockets.delete(socket); }
  webSocketError(socket: WebSocket): void { this.sockets.delete(socket); }
}
