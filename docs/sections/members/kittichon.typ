== Kittichon Chaonawig

*Student ID:* `6731305421` | *Role:* Web Game Client and Documentation

=== Scope

Developed the Vue 3 + TypeScript web application in `web-client/src/`, including the
WebSocket client, protocol parser, controller merger, 60 FPS Mario game engine, retro
audio synthesizer, `/debug` test console, and the Typst project documentation under `docs/`.

=== Implementation

The frontend separates network communication, device parsing, and rendering into focused
TypeScript modules:

#table(
  columns: (1.2fr, 1.8fr),
  [Module], [Responsibility],
  [`deviceProtocol.ts`], [Parses `J,<jx>,<jy>,<btn>,<btn2>` packets, clamps values to `-100..100`, and formats `S,<id>` commands.],
  [`useDeviceSocket.ts`], [Manages `wss://` connection at `/websocket?role=web` with auto-reconnect and `25 s` `"ping"` heartbeat.],
  [`useGameController.ts`], [Merges live STM32 joystick telemetry with keyboard fallback and exposes packet rate `packetHz`.],
  [`audio.ts`], [Dispatches `S,<id>` to hardware and synthesizes NES-style square, triangle, and noise SFX via Web Audio.],
  [`engine.ts`, `level.ts`, `sprites.ts`], [Runs fixed-timestep `60 FPS` Canvas Mario physics, procedural 8-bit sprites, and World `1-1` / `1-2`.],
  [`MarioGameView.vue`, `DebugView.vue`], [Provides gameplay HUD, Top 5 `/api/scores` leaderboard, and a virtual STM32 simulator at `/debug`.],
)

In `useGameController.ts`, hardware input applies a `12`-unit deadzone on `joyX`, maps
`joyY > 55` to jump, `joyY < -60` to duck, and `btn` or `btn2` to sprint. Both physical
and keyboard inputs merge cleanly into `getInputSnapshot()` every frame. When an in-game
event fires, `RetroAudio.play` transmits `S,<id>` over the WebSocket if hardware SFX is
enabled while playing synchronized browser synth audio. The `/debug` route can simulate
`J,...` frames and test `S,1`–`S,8` triggers independently of the physical hardware.
