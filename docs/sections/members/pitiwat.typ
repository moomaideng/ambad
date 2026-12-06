== Pitiwat Kittiwimonchai

*Student ID:* `6732023621` | *Role:* STM32 Firmware and Cloud Backend

=== Scope

Built the STM32 Nucleo-F401RE FreeRTOS firmware in `stm32-firmware/` and the Cloudflare
Workers Durable Object backend in `web-client/server/index.ts`, covering DMA sensor
sampling, UART interrupts, buzzer SFX patterns, WebSocket relaying, and SQLite scores.

=== Implementation

In `stm32-firmware/Core/Src/main.c`, HAL uses `TIM11` as its timebase so FreeRTOS owns
`SysTick`. Four tasks and one queue coordinate acquisition, communication, and audio:

#table(
  columns: (1.1fr, 0.9fr, 1.8fr),
  [Task / Queue], [Rate / Size], [Responsibility],
  [`HeartbeatTask`], [`500 ms`, `osPriorityLow`], [Toggles `LD2` on `PA5` at `2 Hz` to confirm scheduler health.],
  [`SensorTask`], [`20 ms` / `50 Hz`], [Reads `ADC1` DMA `adc_buf[2]` and switches, scales axes, debounces buttons.],
  [`UartCommsTask`], [`40 ms` / `25 Hz`], [Sends `J,<jx>,<jy>,<btn>,<btn2>` to `USART1` and `USART2`; starts RX IRQ.],
  [`SpeakerTask`], [Blocked on `AudioQueue`], [Dequeues SFX IDs `1` to `8` and drives `BUZZER` patterns via `buzzer_beep`.],
  [`AudioQueue`], [`8 × uint16_t`], [Buffers incoming `S,<id>` commands from `HAL_UART_RxCpltCallback`.],
)

`SensorTask` applies a `±150` count deadzone around `2048` and scales to `-100..100`, while
`debounce_btn` requires two identical samples over `40 ms`. On the downlink path,
`HAL_UART_RxCpltCallback` parses `S,<id>` byte-by-byte and pushes IDs into `AudioQueue`.

```c
static int16_t map_axis(uint32_t raw) {
  int32_t centered = (int32_t)raw - 2048;
  if (centered > -150 && centered < 150) return 0;
  int32_t scaled = (centered * 100) / 1950;
  if (scaled > 100) scaled = 100;
  if (scaled < -100) scaled = -100;
  return (int16_t)scaled;
}
```

On the cloud side, `WebSocketHibernationServer` accepts `/websocket?role=device` and
`?role=web` upgrades using `ctx.acceptWebSocket` and `serializeAttachment` so connection
metadata survives Durable Object hibernation. `setWebSocketAutoResponse` answers `"ping"`
with `"pong"` without waking the object, while `device` frames forward only to `web`
clients and vice versa. The `/api/scores` route queries an embedded SQLite `scores` table,
skipping zero-point runs and returning the Top 5 entries.
