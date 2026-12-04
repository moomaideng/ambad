# STM32 Firmware

Firmware for the **STM32 Nucleo-F401RE** (`STM32F401RE`) built with **STM32CubeIDE**, HAL drivers, and **FreeRTOS (`CMSIS_V2`)**.

---

## Configuration Overview

- **MCU / Board:** STM32F401RE (Nucleo-F401RE)
- **RTOS:** FreeRTOS (`CMSIS_V2`)
- **HAL Timebase Source:** `TIM11` *(separated from `SysTick` used by FreeRTOS)*

---

## FreeRTOS Tasks & Queues

| Name | Type | Priority | Stack (Words) | Role |
| :--- | :--- | :--- | :--- | :--- |
| `HeartbeatTask` | Task | `osPriorityLow` | 128 | **Active** — Toggles onboard `LD2` (`PA5`) every 500 ms |
| `SensorTask` | Task | `osPriorityNormal` | 256 | **Active** — Reads Joystick (`ADC1` DMA + `JOY_SW`) and `EXT_BTN` with 2-sample (`40 ms`) debouncing; scales axes to `-100..100` |
| `UartCommsTask` | Task | `osPriorityNormal` | 512 | **Active** — Transmits `J,<jx>,<jy>,<btn>,<btn2>` over `USART1` (ESP32-S3) & `USART2` (PC), and receives `S,<id>` via `USART1` RX interrupt |
| `SpeakerTask` | Task | `osPriorityBelowNormal` | 256 | **Active** — Waits on `AudioQueue` and drives `TMB12A05` active buzzer (`GPIO_Output`) beep patterns |
| `AudioQueue` | Queue | — | 8 × `uint16_t` | **Active** — Buffers SFX IDs (`1..8`) from `USART1` RX interrupt to `SpeakerTask` |

---

## Current Peripherals

- **`ADC1` + DMA (Circular):** `IN0` (`PA0`) and `IN1` (`PA1`) reading Joystick `VRx` / `VRy` (powered at `3V3`), Scan + Continuous mode, `84 Cycles` sampling time.
- **`JOY_SW` (`PA4`, Arduino `A2`):** `GPIO_Input` with `Pull-up` (active low when pressed).
- **`EXT_BTN` (`PB0`, Arduino `A3`):** `GPIO_Input` with `Pull-up` for external 3-pin Key Switch module (`btn2`, active low).
- **`BUZZER` (`PA6`, Arduino `D12`):** `GPIO_Output` (`Push-Pull`, initial `Low`) driving 3-pin `TMB12A05` active buzzer module.
- **`USART1` (`PA9` / `PA10`, Arduino `D8` / `D2`):** `Asynchronous` @ `115200` bps (with global interrupt enabled) for STM32 ↔ ESP32-S3 communication.
- **`USART2` (`PA2` / `PA3`):** `Asynchronous` @ `115200` bps (ST-Link Virtual COM Port for PC testing).

---

## Runtime Flow

```mermaid
flowchart LR
    Sensors --> SensorTask --> UartCommsTask <--> ESP32["ESP32-S3 (UART)"]
    UartCommsTask --> AudioQueue --> SpeakerTask --> Speaker
```

1. **Uplink:** `SensorTask` reads and processes sensor inputs, and `UartCommsTask` sends the latest state over UART.
2. **Downlink:** `UartCommsTask` receives commands from the ESP32-S3 and pushes a sound ID into `AudioQueue`.
3. **Audio:** `SpeakerTask` waits on `AudioQueue` and plays beep patterns on the `TMB12A05` active buzzer without blocking sensor reads or UART.
4. **Heartbeat:** `HeartbeatTask` blinks `LD2` every 500 ms independently as a live status check.

---

## Sampling & Transmission Rates

### How `ADC1` + `DMA` Works
- **`ADC1` (`Scan` + `Continuous`, `84 Cycles`):** `Scan` reads both joystick channels in order (`Rank 1: PA0 / VRx` → `Rank 2: PA1 / VRy`), while `Continuous` automatically restarts the next scan as soon as both finish. `84 Cycles` gives the internal ADC capacitor enough time to charge from the joystick potentiometer so X and Y values do not bleed into each other.
- **`DMA` (`Circular`, `Peripheral → Memory`, `Memory Increment`):** Instead of the CPU polling `ADC1` for every reading, DMA automatically copies each converted value from `ADC1` into `adc_buf[0]` (`VRx`) and `adc_buf[1]` (`VRy`) in RAM. `Circular` mode loops back to `adc_buf[0]` after filling `adc_buf[1]`, keeping `adc_buf` continuously up to date in the background.

### Task & Link Rates

| Stage | Setting / Rate | Why This Value |
| :--- | :--- | :--- |
| **`ADC1` + DMA (Circular)** | Hardware background | Keeps `adc_buf` continuously fresh in RAM with zero CPU overhead. |
| **`SensorTask`** | `osDelay(20)` (`50 Hz`) | Reads `adc_buf` + `JOY_SW` and scales to `-100..100`, keeping `joy_state` fresher than the UART send rate while yielding CPU to other tasks. |
| **`UartCommsTask`** | `osDelay(40)` (`25 Hz`) | Sends `J,<jx>,<jy>,<btn>` at `115200` bps. Responsive enough for the `60 FPS` web game (well within the web client's `500 ms` input timeout) without flooding ESP32 Wi-Fi or Cloudflare WebSocket with unnecessary frames. |
| **`HeartbeatTask`** | `osDelay(500)` (`2 Hz`) | Visually confirms the FreeRTOS scheduler is alive. |