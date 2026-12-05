# Web Client & WebSocket Hub

Interactive web client and Cloudflare Durable Object WebSocket relay for `ambad`, built with **Vite + Vue 3 (TypeScript)** and **Cloudflare Workers**.

---

## Tech Stack

- **Frontend:** Vite + Vue 3 (TypeScript), Vue Router, `@vueuse/core`
- **Backend / Relay:** Cloudflare Workers + Durable Objects (`WebSocketHibernationServer` in `server/index.ts`)
- **CLI / Package Manager:** `pnpm` + `wrangler` (`@cloudflare/vite-plugin`)

---

## Structure

```text
web-client/
├── wrangler.jsonc                        # Worker & Durable Object config ("new_sqlite_classes")
├── server/
│   └── index.ts                          # Worker entrypoint (/websocket, /api/scores) + WebSocketHibernationServer DO
└── src/
    ├── assets/main.css                   # Base global styles
    ├── composables/
    │   ├── useDeviceSocket.ts            # Browser WebSocket client (via VueUse)
    │   └── useGameController.ts          # Merges STM32 joystick stream + keyboard fallback
    ├── protocol/
    │   └── deviceProtocol.ts             # Parses `J,<jx>,<jy>,<btn>` & formats `S,<id>` SFX commands
    ├── game/
    │   ├── types.ts                      # Game & entity types
    │   ├── sprites.ts                    # Procedural 8-bit NES pixel-art sprite sheet
    │   ├── level.ts                      # World 1-1 (Overworld) & World 1-2 (Underground)
    │   ├── audio.ts                      # Dual-output Web Audio + STM32 `S,<id>` SFX dispatcher
    │   └── engine.ts                     # Fixed-timestep 60 FPS Mario physics & canvas renderer
    ├── router/index.ts                   # Vue Router routes (`/` game, `/debug` simulator)
    ├── views/
    │   ├── MarioGameView.vue             # Main classic Mario game + live controller telemetry
    │   └── DebugView.vue                 # Raw WebSocket tester + Virtual STM32 joystick simulator
    ├── App.vue
    └── main.ts
```

---

## Device ↔ Game Protocol (`src/protocol/deviceProtocol.ts`)

| Direction | Message | Meaning |
| :--- | :--- | :--- |
| **Device → Web** | `J,<jx>,<jy>,<btn>[,<btn2>]` | Joystick X/Y (`-100..100`, up jumps) and sprint button(s) (`0\|1`) |
| **Device → Web** *(optional)* | `L,<val>` | Ambient light (`0..100`) to darken/brighten scene |
| **Web → Device** | `S,<id>` | Play speaker SFX (`1` Jump, `2` Coin, `3` Stomp, `4` Powerup, `5` Bump, `6` Break, `7` Die, `8` Win) |

---

## How the WebSocket Hub Works (`server/index.ts`)

```mermaid
flowchart LR
    ESP["ESP32-S3<br/>/websocket?role=device"] ---|"wss://"| DO["Durable Object: default<br/>(WebSocketHibernationServer)"]
    DO ---|"wss://"| WEB["Browser Client<br/>/websocket?role=web"]
```

- **Single Shared Room:** All `/websocket` requests route to `env.WEBSOCKET_HIBERNATION_SERVER.getByName("default")` (automatically created on first request).
- **Role-Based Forwarding:** Connections tag themselves via `?role=device` or `?role=web`.
  - Messages from `device` are forwarded only to `web` clients.
  - Messages from `web` are forwarded only to `device` clients.
- **Hibernation & Keep-Alive:**
  - Uses `this.ctx.acceptWebSocket()` so the Durable Object sleeps after ~10s of inactivity (`0` compute usage) while keeping connections open at the edge.
  - Connection metadata (`id`, `role`) is saved with `serializeAttachment()` and restored in `constructor()` when waking up.
  - Sending `"ping"` returns `"pong"` via `setWebSocketAutoResponse` without waking the Durable Object.
- **Cloud Leaderboard (`/api/scores`):** Uses Durable Object SQLite (`this.ctx.storage.sql` via `new_sqlite_classes` in `wrangler.jsonc`) to store game scores and serve the Top 5 leaderboard (`GET` / `POST /api/scores`) without an external database.

---

## Extending Into a Game or Interactive App

- **Rendering (2D / 3D):** Add an HTML5 `<canvas>` (`requestAnimationFrame`), **Phaser 3** / **PixiJS** (2D), or **Three.js** (3D) inside a view while Vue manages UI overlays (menus, scores, status).
- **Multi-Page Views:** Use `vue-router` to add extra routes later (e.g., `/debug` for live sensor telemetry and speaker testing).
- **Cloud Persistence (Optional):** Use `this.ctx.storage.sql` in `WebSocketHibernationServer` if you need persistent scores, session logs, or device settings.

---

## Commands

```bash
pnpm run dev             # Start local dev server (localhost:5173)
pnpm run dev -- --host   # Expose on local LAN (for ESP32 local testing)
pnpm run build           # Type-check (vue-tsc) and build production bundle
pnpm run cf-typegen      # Regenerate worker Env types after editing wrangler.jsonc
pnpm run deploy          # Build and deploy to Cloudflare Workers
```