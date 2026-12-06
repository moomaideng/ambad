#import "../template.typ": figure-placeholder

= Architecture

#figure-placeholder("System block diagram: Hardware, STM32, ESP32-S3, Cloudflare, and Web Client", "docs/assets/diagrams/")

== Data Flow

- *Device to Web:* STM32 reads the joystick and buttons, applies deadzone scaling (`-100..100`) and 2-sample (`40 ms`) debouncing, and sends `J,<jx>,<jy>,<btn>,<btn2>` over UART at `25 Hz` (`115200` bps). ESP32-S3 forwards each line over `wss://` to the Cloudflare Durable Object, which relays it to connected web clients.
- *Web to Device:* Game events or debug triggers send `S,<id>` (`1`–`8`) back through the Durable Object and ESP32-S3 to STM32 `USART1` RX interrupt, pushing the ID into `AudioQueue` for `SpeakerTask` to drive the `TMB12A05` buzzer.
- *Leaderboard:* Finished runs post scores to `/api/scores` on the Cloudflare Worker, which stores and serves the Top 5 leaderboard in Durable Object SQLite.

== Messages

#table(
  columns: (auto, auto, 1fr),
  [Direction], [Format], [Description],
  [Device → Web], [`J,<jx>,<jy>,<btn>,<btn2>`], [Joystick X/Y (`-100..100`) and button states (`0` or `1`) sent at `25 Hz`.],
  [Web → Device], [`S,<id>`], [Play buzzer SFX (`1` Jump, `2` Coin, `3` Stomp, `4` Powerup, `5` Bump, `6` Break, `7` Die, `8` Win).],
  [Web ↔ Cloud], [`GET` / `POST /api/scores`], [Fetch or submit Top 5 leaderboard scores stored in Durable Object SQLite.],
)
