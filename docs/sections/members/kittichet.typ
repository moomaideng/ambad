== Kittichet Arayasujin

*Student ID:* `6732005321` | *Role:* ESP32-S3 Wi-Fi Bridge and Testing

=== Scope

Configured the PlatformIO workspace for the ESP32-S3-N16R8 in `esp32-bridge/`, developed
the bidirectional UART-to-WebSocket relay firmware, managed Wi-Fi and TLS credentials, and
executed end-to-end latency and connectivity verification across all subsystems.

=== Implementation

The bridge targets `esp32-s3-devkitc-1` configured in `platformio.ini` for the N16R8
module with 16 MB QIO flash, 8 MB OPI PSRAM, and the `links2004/WebSockets` library. In
`esp32-bridge/src/main.cpp`, `Serial1` binds to `GPIO 18` RX and `GPIO 17` TX at
`115200` bps while USB `Serial` logs `[TX]` and `[WS RX]` diagnostics to the host PC.

At startup, the ESP32-S3 connects to a 2.4 GHz Wi-Fi network from gitignored `secrets.h`
and opens a TLS WebSocket to `ambad.dec48.workers.dev` on port `443` at
`/websocket?role=device`, with `setReconnectInterval(3000)` and a `25 s` `"ping"`
heartbeat. In `loop()`, newline-delimited frames from `Serial1` are trimmed and sent via
`ws.sendTXT(line)`. Incoming `WStype_TEXT` payloads in `onWsEvent` ignore `"pong"` and
forward commands such as `S,1` to the STM32 over `Serial1.println(msg)`.

```cpp
while (Serial1.available()) {
  char c = static_cast<char>(Serial1.read());
  if (c == '\n') {
    line.trim();
    if (line.length() > 0 && wsConnected) {
      ws.sendTXT(line);
      Serial.printf("[TX] %s\n", line.c_str());
    }
    line = "";
  } else if (c != '\r') { line += c; }
}
```

System integration was verified in three stages:

#table(
  columns: (1fr, 1.5fr, 1.4fr),
  [Stage], [Test Method], [Observed Result],
  [STM32 UART], [Read `USART2` on ST-Link VCP at `115200` bps], [Steady `J,<jx>,<jy>,<btn>,<btn2>` output at `25 Hz`],
  [ESP32 Bridge], [Monitor USB `Serial` and `/debug` WebSocket view], [`[TX]` and `[WS RX]` relay with `25 s` keep-alive],
  [Full Gameplay], [Play World `1-1` and `1-2` over live `wss://` link], [Responsive Mario input, buzzer SFX, Top 5 score saved],
)
