#import "../template.typ": figure-placeholder

= Hardware

== Components

#table(
  columns: (1.2fr, 1.1fr, 1.5fr),
  [Component], [Interface], [Role],
  [STM32 Nucleo-F401RE], [MCU running FreeRTOS `CMSIS_V2`],
  [Samples inputs via `ADC1` DMA and GPIO, processes state, drives the buzzer, and
  communicates over UART.],
  [ESP32-S3-N16R8], [Wi-Fi and `Serial1` at `115200` bps],
  [Bridges STM32 UART to the Cloudflare WebSocket over `wss://`.],
  [2-Axis Analog Joystick], [`ADC1` channels `IN0`, `IN1` and `GPIO_Input`],
  [Provides `jx` and `jy` analog axes powered at `3.3 V` and stick button `btn`.],
  [Key Switch Module], [`GPIO_Input` with internal pull-up],
  [External 3-pin action button `btn2`, wired active low.],
  [`TMB12A05` Active Buzzer], [`GPIO_Output` push-pull],
  [3-pin 5 V active buzzer module playing SFX patterns `S,1` to `S,8`.],
)

== Pinout

#table(
  columns: (1fr, 1.1fr, 1.3fr),
  [STM32 Pin], [Connected To], [Configuration],
  [`PA0` / `ADC1_IN0`], [Joystick `VRx`], [Analog, circular DMA, `84 Cycles`],
  [`PA1` / `ADC1_IN1`], [Joystick `VRy`], [Analog, circular DMA, `84 Cycles`],
  [`PA4` / `A2`], [Joystick `SW` as `JOY_SW`], [`GPIO_Input` with pull-up, active low],
  [`PB0` / `A3`], [Key switch as `EXT_BTN`], [`GPIO_Input` with pull-up, active low],
  [`PA6` / `D12`], [`TMB12A05` as `BUZZER`], [`GPIO_Output` push-pull, initial low],
  [`PA9` / `PA10` on `D8` / `D2`], [ESP32-S3 `GPIO 18` RX / `GPIO 17` TX],
  [`USART1` at `115200` bps, shared `GND` and `3.3 V`],
  [`PA2` / `PA3`], [ST-Link VCP], [`USART2` at `115200` bps for PC debug],
)

#figure-placeholder("Hardware setup and wiring photo", "docs/assets/images/")
