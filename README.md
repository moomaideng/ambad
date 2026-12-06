# ambad

Final project for **Embedded System Lab (Fall 2026)** — an IoT device built with an **STM32** microcontroller, an **ESP32-S3** Wi-Fi bridge, a cloud messaging layer, and a web client.

---

## Architecture

```mermaid
flowchart LR
    HW["Sensors & Actuators<br/>Joystick, Key Switch,<br/>Active Buzzer (TMB12A05)"]
    STM["STM32<br/>Sensors, Processing & Audio"]
    ESP["ESP32-S3<br/>Wi-Fi Bridge"]
    CLOUD["Cloudflare Workers<br/>Durable Object WebSocket Hub"]
    WEB["Web Client<br/>Vue 3 Mario Game & Debug UI"]

    HW <--> STM
    STM <-->|"UART (115200 bps)"| ESP
    ESP <-->|"Wi-Fi (WSS)"| CLOUD
    CLOUD <-->|"WebSocket"| WEB
```

## How Data Flows

- **Device → Web:** The STM32 reads the joystick and push button, handles local processing (deadzone, scaling, debouncing), and sends `J,<jx>,<jy>,<btn>,<btn2>` over UART to the ESP32-S3. The ESP32-S3 forwards it over Wi-Fi (`wss://`) to the Cloudflare Durable Object, which relays live updates to the web client.
- **Web → Device:** Game events or test triggers on the web client send sound commands (`S,<id>`) back through the Cloudflare Durable Object to the ESP32-S3, which relays them over UART to the STM32 to drive beep patterns on the active buzzer (`TMB12A05`).
- **Cloud Leaderboard:** Finished runs on the web client are saved to the Durable Object's built-in SQLite database (`GET` / `POST /api/scores`) to display a shared Top 5 leaderboard.

---

## Hardware Overview

| Part | Interface | Role |
| :--- | :--- | :--- |
| **Joystick** | 2× ADC + GPIO (`SW`) | 2-axis analog input (`jx`, `jy`) and stick button (`btn`) |
| **Key Switch Module** | GPIO (`Input`) | External 3-pin action button (`btn2`) |
| **Active Buzzer (`TMB12A05`)** | GPIO (`Output`) | 3-pin 5V active buzzer module for SFX beep patterns (`S,1`–`S,8`) |
| **STM32 ↔ ESP32-S3** | UART (3.3V + common `GND`) | Bidirectional data and command link (`115200` bps) |

---

## Project Structure

Details and setup notes for each part are in their respective `README.md`:

- **[`stm32-firmware/`](stm32-firmware/README.md)** — **STM32 Nucleo-F401RE** (`FreeRTOS CMSIS_V2`):
  - `ADC1` + `DMA` (Circular) continuously samples joystick X/Y, with deadzone/scaling (`-100..100`) and 2-sample (`40 ms`) software debouncing for `JOY_SW` + `EXT_BTN`.
  - `USART1` (`115200` bps) sends `J,<jx>,<jy>,<btn>,<btn2>` at `25 Hz` (`40 ms`) and receives `S,<id>` via RX interrupt into `AudioQueue` to drive `TMB12A05` beep patterns in `SpeakerTask`.
- **[`esp32-bridge/`](esp32-bridge/README.md)** — **ESP32-S3-N16R8** (`PlatformIO` / `Arduino`):
  - Bridges `Serial1` (`GPIO 18` RX / `GPIO 17` TX @ `115200` bps) bidirectionally with the Cloudflare WebSocket (`wss://.../websocket?role=device`), including auto-reconnect and `25s` `ping`/`pong` keep-alive.
- **[`web-client/`](web-client/README.md)** — **Vue 3 + Cloudflare Workers**:
  - `60 FPS` HTML5 Canvas Mario game (`/` with World `1-1` & `1-2`, keyboard + joystick input, dual Web Audio & hardware `S,<id>` SFX) and `/debug` WebSocket/joystick simulator.
  - Cloudflare Durable Object (`WebSocketHibernationServer`) relays `device` ↔ `web` messages with hibernation support and stores the Top 5 leaderboard in built-in SQLite (`GET` / `POST /api/scores`).
- **[`docs/`](docs/README.md)** — **Typst Final Report:**
  - Modular `.typ` source files (`docs/main.typ`, `docs/sections/`, and per-member files under `docs/sections/members/`) compiled to `docs/build/ambad-report.pdf`.
