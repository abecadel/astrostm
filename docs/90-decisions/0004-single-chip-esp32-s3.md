# 0004 — One chip instead of STM32 + ESP32 (proposed)

- Status: **proposed**, waiting for the user's confirmation
- Date: 2026-11-30
- Supersedes (if accepted): the "Firmware" row of [0002](0002-project-choices.md)

## Why reconsider
The user asked for everything on one chip. The original split (STM32 does timing and safety, ESP32
does radio) was a conservative default, but:
- **The first target does not need hard real-time.** The Discovery's MC006 board generates the
  stepper pulses itself; the box only speaks the Sky-Watcher serial protocol at 9600 baud
  ([skywatcher](../20-protocols/skywatcher.md)). The CEM25P is the same (RS-232 commands).
- **Later non-GoTo mounts** need step pulses, but hardware pulse engines on ESP32 (RMT/MCPWM) and
  RP2350 (PIO) reach ~200 kSteps/s (FastAccelStepper), far above telescope needs (~1–20 kHz).
  OnStepX, the most popular DIY telescope controller, runs on a plain ESP32.
- Two chips cost an inter-chip protocol, two firmwares, two flashing tools and more wiring.
- Our driver code (`firmware/stm32/drivers/skywatcher`) is plain C with host tests and no HAL,
  so it moves to any chip unchanged.

## Requirement that decides it: iPhone
iPhone Safari has **no Web Bluetooth, WebUSB or Web Serial**; the only path is **Wi-Fi**
(relay page / later Capacitor). So the chip needs Wi-Fi **and** BLE (Android/desktop) **and**
native USB (cable fallback).

## Options
| Chip / board | Wi-Fi | BLE | Native USB device | RTOS / C | Pulses for steppers | Price (PL) | Verdict |
|---|---|---|---|---|---|---|---|
| **ESP32-S3 — Seeed XIAO ESP32S3** | ✅ | ✅ 5.0 | ✅ USB-OTG, TinyUSB in ESP-IDF (CDC; WebUSB via vendor class) | FreeRTOS **built into** ESP-IDF, C | RMT/MCPWM ~200 kHz | ≈ 39 PLN, Kamami | **recommended** |
| RP2350 — Raspberry Pi Pico 2 W | ✅ (CYW43439 over SPI) | ✅ 5.2 (BTstack) | ✅ TinyUSB is the SDK's stack | FreeRTOS SMP port, C | PIO: best-in-class | ≈ 33 PLN, Kamami | good runner-up; radio is a separate chip on a slow bus, micro-USB |
| STM32WB55 (WeAct) | ❌ | ✅ | ✅ | STM32Cube + FreeRTOS | timers | ≈ 15–20 PLN, not at Kamami | **fails iPhone** (no Wi-Fi) |
| Bouffalo BL616 (Sipeed M0P) | ✅ Wi-Fi 6 | ✅ 5.3 | ✅ USB 2.0 HS | own SDK, FreeRTOS | timers | ≈ 20 PLN (import) | single chip with everything, but young SDK, docs partly Chinese, no PL shops |
| Silicon Labs SiWG917 | ✅ Wi-Fi 6, very low power | ✅ | ❌ (USB only on the kit's debugger) | Simplicity SDK | timers | kit ≈ 150+ PLN | no USB device, pricey kits |
| Realtek RTL8720DN (BW16) | ✅ 2.4 + **5 GHz** | ✅ 5.0 | ❌ USB through a bridge | Ameba SDK / Arduino | timers | ≈ 20 PLN | weak support, no native USB |
| Nordic nRF5340 + nRF7002 | ✅ | ✅ | ✅ | Zephyr | timers | DK ≈ 230 PLN | two chips, expensive |
| Raspberry Pi Zero 2 W (Linux) | ✅ | ✅ | ✅ gadget mode | Linux (could run INDI, plate solving) | not real-time | ≈ 83 PLN, often out of stock | different philosophy (ASIAIR-like); slow boot, SD corruption on power cuts, more power |
| any other STM32 | ❌ no STM32 has Wi-Fi | — | — | — | — | — | needs a second chip for iPhone |
| ESP32-C3 alone | ✅ | ✅ | ⚠ fixed USB-Serial-JTAG only (no custom descriptors), 1 core | FreeRTOS, C | RMT, fewer channels | ≈ 25 PLN | workable, but weaker USB and single core |

## Proposal
**Single Seeed XIAO ESP32-S3**: ESP-IDF (C, FreeRTOS, TinyUSB).
- Core 0: Wi-Fi/BLE stacks; core 1: mount task (protocol, tracking, safety, STOP).
- Safety stays independent of the radio: mount task has its own watchdog; lost link → stop
  slewing (tracking continues).
- Host tests, 100% coverage and sanitizers stay as they are (ADR 0003); only the board layer is new.
- Interfaces: UART1 → level shifter → MC006 (Sky-Watcher), UART2 → MAX3232 → CEM25P.

## Consequences if accepted
- Drop from the kit: BlackPill, ST-Link (S3 flashes and debugs over its own USB-JTAG).
- Rename `firmware/stm32` → `firmware/box` (portable C drivers) + `firmware/esp32s3` (board layer).
- The inter-chip link protocol becomes the phone ↔ box protocol only (already COBS + CRC).
