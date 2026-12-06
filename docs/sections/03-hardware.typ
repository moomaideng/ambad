#import "../template.typ": figure-placeholder

= Hardware

== Components

#table(
  columns: (1.2fr, 1fr, 1.5fr),
  [Component], [Interface], [Role],
  [STM32 Nucleo-F401RE], [MCU (`FreeRTOS CMSIS_V2`)], [Samples inputs via `ADC1` DMA + GPIO, processes state, drives buzzer, speaks UART.],
  [ESP32-S3-N16R8], [Wi-Fi + `Serial1` (`115200` bps)], [Bridges STM32 UART to Cloudflare WebSocket (`wss://`).],
  [2-Axis Analog Joystick], [`ADC1` (`IN0`, `IN1`) + `GPIO_Input`], [Provides `jx`, `jy` analog axes (`3V3`) and stick button (`btn`).],
  [Key Switch Module], [`GPIO_Input` (Pull-up)], [External 3-pin action button (`btn2`, active low).],
  [Active Buzzer (`TMB12A05`)], [`GPIO_Output` (Push-Pull)], [3-pin 5V active buzzer module playing SFX patterns (`S,1`–`S,8`).],
)

== Pinout

#table(
  columns: (1fr, 1fr, 1.2fr),
  [STM32 Pin], [Connected To], [Mode / Notes],
  [`PA0` (`ADC1_IN0`)], [Joystick `VRx`], [Analog, DMA circular (`84 Cycles`)],
  [`PA1` (`ADC1_IN1`)], [Joystick `VRy`], [Analog, DMA circular (`84 Cycles`)],
  [`PA4` (`A2`)], [Joystick `SW` (`JOY_SW`)], [`GPIO_Input` with Pull-up (active low)],
  [`PB0` (`A3`)], [Key Switch (`EXT_BTN`)], [`GPIO_Input` with Pull-up (active low)],
  [`PA6` (`D12`)], [Buzzer `TMB12A05` (`BUZZER`)], [`GPIO_Output` Push-Pull, initial Low],
  [`PA9` / `PA10` (`D8` / `D2`)], [ESP32-S3 `GPIO 18` RX / `GPIO 17` TX], [`USART1` @ `115200` bps (common `GND`, `3V3`)],
  [`PA2` / `PA3`], [ST-Link VCP], [`USART2` @ `115200` bps (PC debug)],
)

#figure-placeholder("Hardware setup and wiring photo", "docs/assets/images/")
