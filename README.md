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

- **[`stm32-firmware/`](stm32-firmware/README.md)** — STM32CubeIDE project for sensor acquisition, local processing, and active buzzer control.
- **[`esp32-bridge/`](esp32-bridge/README.md)** — ESP32-S3 firmware bridging serial data from the STM32 to Wi-Fi and the Cloudflare WebSocket hub.
- **[`web-client/`](web-client/README.md)** — Vue 3 Mario game, `/debug` simulator, and Cloudflare Workers Durable Object WebSocket hub.
