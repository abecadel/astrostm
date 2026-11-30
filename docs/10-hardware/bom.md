# Bill of materials (draft)

> **Update 2026-11-30:** the box is now a single **ESP32-S3** (no STM32): see [ADR 0004](../90-decisions/0004-single-chip-esp32-s3.md) and the current [shopping list](order-kamami.md). STM32 parts below are kept for history.

> Under [ADR 0001](../90-decisions/0001-platform-constraints.md) the phone does the
> heavy compute, so the box shrinks to **STM32 + ESP32-C3 + interface parts**.
> Start with the **M0 kit in [plan §5](../00-overview/plan.md#5-what-to-buy-first-m0-kit--6090)**.
> Variants C/D below (H7 camera, Pi) are kept for reference only.

> Approximate street prices late 2025–2026, incl. VAT. RAM-heavy boards rose
> sharply in 2026 (Raspberry Pi raised prices Dec 2025, Feb & Apr 2026) —
> recheck before ordering. EU shops: botland.com.pl, kamami.pl, TME, Mouser,
> DigiKey, LCSC; AliExpress (WeAct official store).

## Variant A — minimal WiFi bridge (ESP32 only) · ~€20–40
Transparent UDP 11880 bridge → SynScan App / SkySafari work immediately. Good
as a first milestone to prove wiring.

| Item | Part | ~Price |
|---|---|---|
| MCU | Seeed XIAO ESP32-C3 / ESP32-S3 | €5–8 |
| alt | ESP32-S3-DevKitC-1 N8R8 / ESP32-C6-DevKitC-1 | €10–16 |
| Discovery cable | RJ-12 6P6C plugs + 6-core flat cable or RJ-12 screw breakout | €2–5 |
| Level shifter (if 5 V bus) | BSS138 4-ch (Adafruit 757 or clone) | €1–4 |
| Diode / pull-up | BAT54 / 1N5819, 4.7 kΩ | <€1 |
| CEM25P interface | MAX3232 (SP3232) 3.3 V module (bare, no DB9) | €1–3 |
| CEM25P cable | iOptron #8412 RS232-RJ9 or 4P4C cord cut to length | €2–20 |
| Power | MP1584EN buck (5 V) or Pololu D24V10F5 | €1–8 |
| Protection | PTC 0.5–1 A, SMBJ15A, SS34 | €1 |
| Enclosure | ABS ~80×50×25 mm | €3 |

## Variant B — **recommended**: STM32H7 + ESP32 · ~€90–170

| Item | Part | ~Price | Link |
|---|---|---|---|
| Main MCU (opt. 1) | **NUCLEO-H723ZG** (550 MHz, 1 MB flash, Ethernet, ST-LINK V3 onboard) | ~$31 | https://www.st.com/en/evaluation-tools/nucleo-h723zg.html |
| Main MCU (opt. 2) | NUCLEO-H743ZI2 (480 MHz, 2 MB flash) | ~$27–30 | st.com |
| Compact MCU | **WeAct MiniSTM32H743VIT6 / H750VBT6** (DCMI connector, 8 MB SPI flash, µSD) | €12–25 | https://github.com/WeActStudio/MiniSTM32H7xx |
| Budget MCU | WeAct Black Pill STM32F411CEU6 | €4–7 | https://github.com/WeActStudio/WeActStudio.MiniSTM32F4x1 |
| BLE-native alt | P-NUCLEO-WB55 | ~€40–50 | st.com |
| Wireless co-proc | ESP32-S3-DevKitC-1 N8R8 / XIAO ESP32-S3 | €8–16 | https://github.com/espressif/esp-at |
| Discovery interface | RJ-12 tap cable, BSS138 (if needed), 4.7 kΩ | €3–6 | |
| CEM25P interface | MAX3232 + RJ-9 4P4C cord / #8412 + RJ-12 6P6C (iOptron Port power) | €5–25 | |
| ST-4 out | TLP291-4 or 4-ch PC817 module + RJ-12 jack | €2–4 | |
| Power | Pololu D24V22F5 (5 V 2.5 A) + AO3401 + SMBJ15A + fuse + 5.5×2.1 jack + Y-splitter | €15–20 | pololu.com |
| GPS | BN-220 / BN-880 (u-blox M8); SparkFun NEO-M9N (~$70) for quality | €10–20 | |
| RTC | DS3231 + CR2032 | €2–4 | |
| IMU/mag (opt.) | Adafruit BNO085 (~$25) / ICM-20948 (~$17) / LIS3MDL | €15–25 | |
| Focuser (opt.) | TMC2209 (BTT/FYSETC) + NEMA17 0.4–1 A | €5 + €12 | |
| Connectors | RJ-12/RJ-9 PCB jacks, JST-XH, screw terminals | €5 | |
| Enclosure | Al/ABS ~120×80×40 mm | €8–15 | |

## Variant C — all-in-one STM32H747 + onboard WiFi/BLE · ~€110–190

| Item | Part | ~Price |
|---|---|---|
| **Arduino GIGA R1 WiFi** (ABX00063) | STM32H747 (M7 480 MHz + M4), Murata 1DX WiFi/BLE, 76 I/O, camera connector | ~$73 / €70–84 |
| Arduino Portenta H7 (ABX00042) | same SoC + 8 MB SDRAM, needs carrier (~€40–50) | ~€100–115 |
| Interfaces | as Variant B | €25–40 |

Caveats: 3.3 V I/O not 5 V tolerant. Arduino core is Mbed-based — Arm announced
**Mbed OS EOL July 2026**, Arduino moving to Zephyr core; check status. Using the
WiFi chip from STM32Cube without Arduino = porting the CYW4343W/WHD driver (real
work). Upside: no separate ESP32 + UART link.

## Variant D — Linux companion (plate solving, camera, stacking) · ~€250–600+

| Item | Part | ~Price |
|---|---|---|
| SBC | Raspberry Pi 5 4 GB (~$110 after 2026 rises; 2 GB ~$77) / Pi 4 / CM5; or Pi Zero 2 W for light duty | $15–180 |
| alt | STM32MP157F-DK2 (A7 + M4 Linux) | ~€110–150 |
| Camera | ZWO ASI120MM Mini (~$149), ZWO ASI462MC (~$230–250), Player One Mars-C II class (~$200) | $150–250 |
| Guide scope | 30 mm f/4 mini guider | ~$60–80 |
| Software | INDI/Ekos, ASTAP, PHD2, cedar-solve | free |

OV2640/OV5640 DCMI modules (€8–15) are **poor for astronomy** (small pixels,
IR-cut, rolling shutter, high read noise, short exposure) — maybe bright stars,
unreliable for solving.

## Development tools

| Tool | Suggestion | ~Price |
|---|---|---|
| Debug probe | ST-LINK V3MINIE (or Nucleo onboard); ST-Link V2 clone for Black Pill | €12–15 / €3 |
| USB-TTL | FTDI TTL-232R-3V3 **and** -5V; or CP2102/FT232RL with 3.3/5 V jumper | €20–25 / €3–6 |
| USB-RS232 | FTDI FT232R USB-DB9 + iOptron #8412 | €15 + €18 |
| Logic analyzer | 24 MHz 8-ch fx2lafw clone + sigrok/PulseView (→ DSLogic / Saleae later) | €8–12 |
| Oscilloscope | Rigol DHO804 / Siglent SDS800X-HD class | €350–450 |
| Multimeter | auto-ranging + continuity beep | €20–40 |
| Bench supply | 0–30 V / 5 A, current limit (12 V / 1 A first power-up) | €50–80 |
| RJ tooling | crimp tool 4P/6P/8P + plugs + RJ-12 Y breakout/tap | €15–25 |
| Spares | breadboard, Dupont, heat-shrink, 5.5×2.1 pigtails, Y-splitters | €15 |

**First purchase suggestion (cheapest path to a working prototype, ~€60):**
NUCLEO-H723ZG or WeAct H743 + ESP32-S3 DevKitC + RJ-12 breakout/crimp kit +
BSS138 + MAX3232 + MP1584 + logic analyzer clone + CP2102 adapter.
