== Pasin Thanyakasikol

*Student ID:* `6732025921` | *Role:* Hardware Integration and Wiring

=== Scope

Responsible for breadboard assembly, power rail distribution, signal wiring between the
STM32 Nucleo-F401RE and ESP32-S3-N16R8, peripheral selection, and bench calibration of the
analog joystick, external key switch, and active buzzer.

=== Implementation

All sensors and actuators connect to the STM32 Nucleo-F401RE through a shared breadboard
while the ESP32-S3-N16R8 connects over a two-wire UART link and common ground:

- *Power Distribution:* The 2-axis joystick potentiometers draw `3.3 V` from the Nucleo
  `3V3` pin so `VRx` and `VRy` swing strictly within the `0` to `3.3 V` range of `ADC1`.
  The `TMB12A05` buzzer module uses the `5 V` rail for louder output and takes its logic
  trigger from `PA6`. Both MCUs share a common `GND` rail to maintain a stable UART
  reference.
- *Input Wiring:* `VRx` and `VRy` route to `PA0` and `PA1`. The joystick push switch
  `JOY_SW` connects to `PA4`, and the external 3-pin key switch `EXT_BTN` connects to
  `PB0`. Both switch pins use internal pull-ups on the STM32 and pull low to `GND` when
  pressed.
- *Cross-Board UART Link:* `PA9 / USART1_TX` wires to `GPIO 18` RX on the ESP32-S3, and
  `PA10 / USART1_RX` wires to `GPIO 17` TX. Both boards operate at `3.3 V` CMOS logic,
  so no external level shifter is needed.

#table(
  columns: (1.1fr, 1fr, 1.3fr),
  [Signal], [Measured State], [Mapped Output],
  [Joystick Center], [`adc_buf` approx. `2048`], [`jx = 0`, `jy = 0` inside deadzone],
  [Joystick Left / Right], [approx. `0` / `4095` on `PA0`], [`jx = -100` / `+100`],
  [Joystick Down / Up], [approx. `4095` / `0` on `PA1`], [`jy = -100` / `+100` after sign flip],
  [Switches `PA4`, `PB0`], [`3.3 V` idle, `0 V` pressed], [`0` idle, `1` pressed],
  [Buzzer `PA6`], [`0 V` idle, `3.3 V` active], [Silent idle, audible pulse on `S,1`–`S,8`],
)
