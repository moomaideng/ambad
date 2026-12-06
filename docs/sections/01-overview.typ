= Overview

*ambad* is a wireless hardware game controller and audio feedback system built for the 2110366 Embedded System Lab. An STM32 Nucleo-F401RE samples user inputs and drives an active buzzer, an ESP32-S3 relays packets over Wi-Fi, and a Cloudflare Workers Durable Object connects the device to a Vue 3 Mario web game.

== Course Requirements

#table(
  columns: (auto, 1fr),
  [Requirement], [How ambad satisfies it],
  [STM32 ↔ Wi-Fi MCU], [STM32 Nucleo-F401RE communicates with ESP32-S3-N16R8 over `USART1` (`115200` bps). STM32 runs FreeRTOS (`CMSIS_V2`), samples analog inputs via `ADC1` DMA, applies deadzone/scaling and button debouncing, and plays buzzer patterns.],
  [3+ Sensors / Actuators], [1) 2-axis Analog Joystick (`VRx`, `VRy`, `SW`), 2) External Key Switch Module (`EXT_BTN`), 3) Active Buzzer `TMB12A05` (`BUZZER`).],
  [Internet & Cloud], [ESP32-S3 connects over `wss://` to a Cloudflare Workers Durable Object (`WebSocketHibernationServer`) that relays messages to the web client and stores a Top 5 leaderboard in SQLite (`/api/scores`).],
)

== Team Members

#table(
  columns: (1fr, auto, 1fr),
  [Name], [Student ID], [Role],
  [Pasin Thanyakasikol], [`6732025921`], [`[Role]`],
  [Pitiwat Kittiwimonchai], [`6732023621`], [`[Role]`],
  [Kittichet Arayasujin], [`6732005321`], [`[Role]`],
  [Kittichon Chaonawig], [`6731305421`], [`[Role]`],
)

== Project Links

- *Source Repository:* #link("https://github.com/moomaideng/ambad")[https://github.com/moomaideng/ambad]
- *Live Web App:* #link("https://ambad.dec48.workers.dev")[https://ambad.dec48.workers.dev]
