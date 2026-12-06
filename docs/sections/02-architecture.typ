= Architecture

#figure(
  image("../assets/diagrams/architecture.png", width: 100%),
  caption: [End-to-end architecture of ambad from hardware inputs to the Vue 3 web client.],
)

== Data Flow

- *Device to Web:* STM32 reads the joystick and buttons, applies deadzone scaling to
  `-100..100` and 2-sample `40 ms` debouncing, and transmits `J,<jx>,<jy>,<btn>,<btn2>`
  over `USART1` at `25 Hz` and `115200` bps. ESP32-S3 forwards each line over `wss://`
  to the Cloudflare Durable Object, which relays it to connected web clients.
- *Web to Device:* Game events or debug triggers send `S,<id>` for IDs `1` to `8` back
  through the Durable Object and ESP32-S3 to the STM32 `USART1` RX interrupt. The
  interrupt pushes each ID into `AudioQueue` for `SpeakerTask` to drive the `TMB12A05`
  buzzer.
- *Leaderboard:* Finished runs submit scores to `/api/scores` on the Cloudflare Worker,
  which stores and serves the Top 5 leaderboard in Durable Object SQLite.

== Messages

#table(
  columns: (auto, auto, 1fr),
  [Direction], [Format], [Description],
  [Device → Web], [`J,<jx>,<jy>,<btn>,<btn2>`],
  [Joystick X/Y in `-100..100` and button states `0` or `1`, sent at `25 Hz`.],
  [Web → Device], [`S,<id>`],
  [Trigger buzzer SFX: `1` Jump, `2` Coin, `3` Stomp, `4` Powerup, `5` Bump,
  `6` Break, `7` Die, `8` Win.],
  [Web ↔ Cloud], [`GET` / `POST /api/scores`],
  [Fetch or submit Top 5 leaderboard entries in Durable Object SQLite.],
)
