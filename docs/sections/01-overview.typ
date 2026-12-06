= Overview

*ambad* is a wireless hardware game controller and audio feedback system built for the
2110366 Embedded System Lab. An STM32 Nucleo-F401RE samples user inputs and drives an
active buzzer, an ESP32-S3 relays packets over Wi-Fi, and a Cloudflare Workers Durable
Object connects the device to a Vue 3 Mario web game.

== Course Requirements

#table(
  columns: (auto, 1fr),
  [Requirement], [Implementation in ambad],
  [STM32 ↔ Wi-Fi MCU],
  [STM32 Nucleo-F401RE communicates with ESP32-S3-N16R8 over `USART1` at `115200` bps.
  The STM32 firmware runs FreeRTOS `CMSIS_V2`, samples analog axes with `ADC1` DMA,
  applies deadzone scaling and button debouncing, and drives buzzer patterns.],
  [3+ Sensors / Actuators],
  [2-axis Analog Joystick on `VRx`, `VRy`, and `SW`; External Key Switch Module on
  `EXT_BTN`; and `TMB12A05` Active Buzzer on `BUZZER`.],
  [Internet & Cloud],
  [ESP32-S3 connects over `wss://` to a Cloudflare Workers Durable Object,
  `WebSocketHibernationServer`, which relays messages to the web client and stores a
  Top 5 leaderboard in SQLite under `/api/scores`.],
)

== Team Members

#table(
  columns: (1.2fr, auto, 1.4fr),
  [Name], [Student ID], [Role],
  [Pasin Thanyakasikol], [`6732025921`], [Hardware Integration and Wiring],
  [Pitiwat Kittiwimonchai], [`6732023621`], [STM32 Firmware and Cloud Backend],
  [Kittichet Arayasujin], [`6732005321`], [ESP32-S3 Wi-Fi Bridge and Testing],
  [Kittichon Chaonawig], [`6731305421`], [Web Game Client and Documentation],
)

== Project Links

- *Source Repository:* #link("https://github.com/moomaideng/ambad")[https://github.com/moomaideng/ambad]
- *Live Web App:* #link("https://ambad.dec48.workers.dev")[https://ambad.dec48.workers.dev]
