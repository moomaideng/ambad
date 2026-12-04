import { DurableObject } from "cloudflare:workers";

type Role = "device" | "web";

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/websocket") {
			const upgradeHeader = request.headers.get("Upgrade");
			if (!upgradeHeader || upgradeHeader !== "websocket") {
				return new Response("Expected Upgrade: websocket", { status: 426 });
			}
			if (request.method !== "GET") {
				return new Response("Expected GET method", { status: 400 });
			}

			// Get (or lazily create on first request) the Durable Object instance named "default"
			const stub = env.WEBSOCKET_HIBERNATION_SERVER.getByName("default");
			return stub.fetch(request);
		}

		if (url.pathname === "/api/scores") {
			const stub = env.WEBSOCKET_HIBERNATION_SERVER.getByName("default");
			return stub.fetch(request);
		}

		// Reject unknown routes.
		return new Response(null, { status: 404 });
	},
} satisfies ExportedHandler<Env>;

// Shared Durable Object ("default") handling both WebSocket relay and SQLite leaderboard storage.
// Class name is kept to match wrangler.jsonc bindings and v1 SQLite migration.
export class WebSocketHibernationServer extends DurableObject {
	sessions: Map<WebSocket, { id: string; role: Role }>;

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		this.sessions = new Map();

		this.ctx.storage.sql.exec(`
			CREATE TABLE IF NOT EXISTS scores (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				name TEXT NOT NULL,
				score INTEGER NOT NULL,
				world TEXT NOT NULL,
				created_at TEXT DEFAULT CURRENT_TIMESTAMP
			)
		`);

		// Get all WebSocket connections from the Durable Object
		this.ctx.getWebSockets().forEach((ws) => {
			const attachment = ws.deserializeAttachment() as {
				id: string;
				role: Role;
			};
			if (attachment) {
				this.sessions.set(ws, { ...attachment });
			}
		});

		// Sets an application level auto response that does not wake hibernated WebSockets
		this.ctx.setWebSocketAutoResponse(
			new WebSocketRequestResponsePair("ping", "pong"),
		);
	}

	private getTopScores() {
		return this.ctx.storage.sql
			.exec(
				"SELECT id, name, score, world, created_at FROM scores ORDER BY score DESC, id DESC LIMIT 5",
			)
			.toArray();
	}

	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/api/scores") {
			if (request.method === "GET") {
				return Response.json(this.getTopScores());
			}
			if (request.method === "POST") {
				let body: { name?: unknown; score?: unknown; world?: unknown };
				try {
					body = await request.json();
				} catch {
					return Response.json({ error: "Invalid JSON" }, { status: 400 });
				}

				// Clamp and fallback inputs so malformed payloads cannot break the table.
				const name =
					typeof body.name === "string" && body.name.trim()
						? body.name.trim().slice(0, 20)
						: "Player";
				const score = Math.max(0, Math.floor(Number(body.score) || 0));
				const world =
					typeof body.world === "string" && body.world.trim()
						? body.world.trim().slice(0, 8)
						: "1-1";

				// Skip zero-point runs so abandoned games don't clutter the leaderboard.
				if (score > 0) {
					this.ctx.storage.sql.exec(
						"INSERT INTO scores (name, score, world) VALUES (?, ?, ?)",
						name,
						score,
						world,
					);
				}
				return Response.json(this.getTopScores());
			}
			return new Response("Method Not Allowed", { status: 405 });
		}

		const role: Role =
			url.searchParams.get("role") === "device" ? "device" : "web";

		const webSocketPair = new WebSocketPair();
		const [client, server] = Object.values(webSocketPair);
		this.ctx.acceptWebSocket(server);

		const meta = { id: crypto.randomUUID(), role };
		// This is necessary to restore the state of the connection when the Durable Object wakes up.
		server.serializeAttachment(meta);

		// Add the WebSocket connection to the map of active sessions
		this.sessions.set(server, meta);

		return new Response(null, {
			status: 101,
			webSocket: client,
		});
	}

	async webSocketMessage(ws: WebSocket, message: ArrayBuffer | string) {
		const sender = this.sessions.get(ws);
		if (!sender) return;

		const targetRole: Role = sender.role === "device" ? "web" : "device";
		this.sessions.forEach((session, connectedWs) => {
			if (session.role === targetRole) {
				try {
					connectedWs.send(message);
				} catch {
					this.sessions.delete(connectedWs);
				}
			}
		});
	}

	async webSocketClose(ws: WebSocket, code: number, reason: string) {
		this.sessions.delete(ws);
		// RFC 6455 forbids passing 1005/1006/1015 to ws.close(); only echo valid codes.
		if (code === 1000 || (code >= 3000 && code <= 4999)) {
			try {
				ws.close(code, reason);
			} catch {
				// Connection already closed
			}
		}
	}

	async webSocketError(ws: WebSocket) {
		this.sessions.delete(ws);
	}
}
