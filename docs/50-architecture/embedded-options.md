# Embedded architecture options

> Research date 2026-11. `[estimate]` = engineering judgement, `[unverified]` =
> no source found. **Correction applied:** the user's Discovery 150 is an *old
> non-WiFi* model, so the mount link is **wired** (hand-controller port, TTL
> serial) — not UDP 11880. Wiring details: [../10-hardware/](../10-hardware/).

## Findings that shape the design

1. **USB astro cameras (ZWO ASI120MM etc.) are unusable from an MCU.** Vendor
   USB class 0xFF, every wrapper links ZWO's closed `libASICamera2`
   (Linux/macOS/Windows). → If USB astro cameras matter, a Linux processor is
   needed. https://pypi.org/project/pyzwoasi/
2. **Good low-light sensors (IMX290/462/296) are MIPI CSI-2.** STM32H7/MP1 only
   have parallel DCMI. CSI-2 parts: **STM32N6** (+ISP, 4.2 MB SRAM, NPU),
   **STM32MP2**, Raspberry Pi.
3. **No Web Bluetooth on iOS** (2026) → BLE-PWA not viable on iPhone.
4. **Service workers need a secure context** — a PWA on `http://<LAN-IP>` can't
   install/cache. Chrome 142 Local Network Access lets permitted HTTPS pages
   reach private IPs/`.local`; Safari behaviour `[unverified]`.
   → Plan a native wrapper (Capacitor/Flutter). See [phone-app-tech.md](phone-app-tech.md).

## Resource needs by feature `[estimate]`

| Feature | CPU | RAM | Storage |
|---|---|---|---|
| GoTo, tracking, LX200/Alpaca, pointing model | ~100 MHz M4F | 100–300 KB (+ TCP buffers) | 0.5–1 MB code |
| Catalogs: Messier + NGC/IC (~13.9k) + Yale BSC (9,110 stars, 184 KB raw) | — | — | ~0.3–1 MB packed |
| Hipparcos to mag 7–8 (~15–40k stars) | — | — | ~0.5–1 MB packed |
| Autoguiding on ROI (64²–256²) | M7 400–600 MHz | < 130 KB | — |
| Full-frame star detection 1–2 MP | M7/M55 or app processor | 1–4 MB | — |
| Lost-in-space plate solve | ~10 ms on PC (tetra3) + extraction | hash DB | few MB (narrow FOV range) to 100s MB (wide) |

Note: sidereal time / Julian date need **double precision** — M7/M55 have a DP
FPU, M4F/M33 don't (software doubles are fine at these rates, just slower).

## Option comparison

| Option | Wireless | Camera | Plate solve on device | USB astro cams | Effort | Fit |
|---|---|---|---|---|---|---|
| **A. STM32F4/G4/H5 + ESP32** | via ESP32 | none | no | no | medium | mount controller |
| **B. ESP32-S3 alone** | native WiFi+BLE | DVP ≤ 1 MP | marginal | no | low | cheapest; but not STM32 |
| **C. STM32WB/WBA** | BLE only | none | no | no | low-med | ✗ no WiFi → no SkySafari/Alpaca |
| **D. STM32H7 + ESP32** | via ESP32 | DCMI parallel (needs SDRAM + MDMA staging) | narrow FOV | no | high | ROI guiding |
| **E. STM32N6 + ESP32** | via ESP32 | MIPI CSI-2 + ISP | narrow-FOV finder plausible | no | high, young ecosystem | most capable MCU-only |
| **F. STM32MP1/MP2 Linux** | add module | MP2: CSI-2 | yes | yes | very high (custom DDR board) | product-grade only at volume |
| **G. STM32 + Raspberry Pi (Zero 2 W / CM4 / CM5)** | Pi WiFi/BLE | CSI-2 + USB | yes (cedar, ASTAP, astrometry.net) | yes | medium | **full feature list** |

Sources: ESP32-S3 camera limits
https://docs.espressif.com/projects/esp-faq/en/latest/application-solution/camera-application.html ;
STM32N6 https://www.st.com/stm32n6 ; STM32MP257 ~€21/unit;
H7 DCMI→SDRAM overrun (use DCMI→D2 SRAM→MDMA→SDRAM, AN5020).

## STM32 ↔ ESP32 link
- **ESP-AT over UART** — simplest, few Mbit/s, AT semantics. OK for LX200/JSON.
- **ESP-Hosted-MCU** — ESP as network/BLE co-processor via SPI/SDIO; STM32 host
  needs porting (`port/os/stm32/` exists, official support unclear).
  https://github.com/espressif/esp-hosted-mcu
- **Custom RPC (recommended)** `[estimate]` — the ESP32 runs all network-facing
  code (HTTP/WebSocket, Alpaca, LX200, BLE, mDNS); the STM32 does hard real-time
  (mount serial, ST-4, focuser, timing, model). Link: UART 1–3 Mbaud or SPI,
  COBS framing + CRC, CBOR/protobuf payload.

## Plate solving on MCU?
- tetra3 / Cedar-Solve: 4-star pattern hash, default DB 10–30° FOV to mag 7,
  ~10 ms solve on PC, ~10″ accuracy. Rust port exists (`tetra3` crate) but sized
  for Linux RAM.
- cedar-detect: < 10 ms/MP on Pi 4. Estimated 20–80 ms/MP on M7 @ 480 MHz.
  ⚠ fails under heavy light pollution in PiFinder tests (SEP fallback helps).
- Precedent: CubeSat trackers mostly on Pi (SOST, StarberrySense); neural star
  ID on Cortex-M7 at 99% (https://pmc.ncbi.nlm.nih.gov/articles/PMC7663297/).
  No open classic LIS solver on Cortex-M found.
- **Verdict:**
  - Finder-camera solve (fixed 10–15° FOV, mag ≤ 6.5–7, DB of a few MB in
    OctoSPI/SD) on **STM32N6 / H7 is feasible** but custom work.
  - Solving through the main/guide scope (< 2° FOV) on MCU: **not practical** →
    Linux companion, or **offload to phone** (send JPEG or just a centroid list —
    a few hundred bytes).

## Autoguiding
- Centroid on background-subtracted ROI + calibration matrix + per-axis
  algorithm. < 1 ms/frame on H7 for 64×64 `[estimate]`.
- PHD2 algorithms portable: Hysteresis, Resist Switch, LowPass2 trivial; PPEC
  (Gaussian process, Klenske et al. 2016) feasible on M7 with care. INDIGO has a
  C GP guider.
- Output: **ST-4** (CEM25P has one) or serial pulse-guide (iOptron `:M[n|s|e|w]`,
  Sky-Watcher via rate changes).
- **Alt-az caveat:** guiding the Discovery fights field rotation; INDI users
  report problems. → Guiding = CEM25P feature; Discovery gets closed-loop
  "plate-solve & re-center" instead.

## Autofocus
- Drivers: TMC2209 (UART, StealthChop, StallGuard homing) for NEMA 11/14/17, or
  ULN2003 + 28BYJ-48 (cheap, backlash).
- Emulate **Moonlite** protocol (`:GP#`, `:SNxxxx#`, `:FG#`, `:FQ#`, `:GI#`) and
  **Alpaca Focuser**. ZWO EAF = closed SDK — don't drive it from MCU.
  Reference: myFocuserPro2.
- HFR on guide ROI is MCU-cheap; focusing the *main* camera needs its frames
  (Linux host or phone).

## Firmware stack

| Stack | Role | Notes |
|---|---|---|
| **ESP-IDF (FreeRTOS)** on ESP32 | network/BLE | most mature: lwIP, esp_http_server+WS, mDNS, NimBLE |
| **STM32Cube + FreeRTOS** on STM32 | real-time | required for DCMI/DCMIPP/ISP/MDMA camera paths |
| Zephyr | both | broad support; thinner camera support |
| Arduino/STM32duino | prototype | OnStepX proves it; weak for DMA-heavy work |
| Rust Embassy | STM32 (no camera) | nice async; esp-hal 1.0 (Oct 2025) but WiFi/BLE (`esp-radio`) still beta |

Recommendation: ESP-IDF on ESP32 + STM32Cube/FreeRTOS on STM32 (or Embassy if no
camera on STM32). Keep astro math + protocol parsers as portable libraries with
host-side unit tests.

## Phone/3rd-party protocols

| Protocol | Feasibility | Clients | Plan |
|---|---|---|---|
| LX200 over TCP 4030 | trivial | SkySafari ("LX200 GPS/ACF"), Stellarium Mobile, ASIAIR | implement; SkySafari reconnects per command |
| ASCOM Alpaca (+UDP 32227) | ESP32 OK | NINA, SharpCap, ASCOM Remote | Telescope + Focuser (Camera later). Prior art: esp32-idf-ascom-alpaca |
| INDI XML | heavy | KStars/Ekos | skip on MCU; run real INDI on Pi if added |
| WebSocket + JSON | easy | our app | **primary app channel**, 2–10 Hz status push |
| BLE GATT | easy (NimBLE) | native apps | provisioning + fallback control |
| mDNS/DNS-SD | easy | all | `astrostm.local`, advertise `_http._tcp`, Alpaca, LX200 |
| SynScan UDP 11880 emulation | easy | SynScan Pro app, ASIAIR | optional: makes the wired Discovery look like a WiFi one |

## Astronomy math & catalogs
- **ERFA** (BSD-3 SOFA derivative, C89, doubles) — strip to ~30 funcs
  (~50–100 KB) `[estimate]`. Rust: `erfars`, `sofars`.
- **Meeus** (libnova LGPL, astro-rust) — ~1″, plenty for amateur pointing.
  Refraction: Bennett/Saemundsson.
- **Astronomy Engine** (MIT, C/JS/Python) — see open-source survey.
- Pointing: Taki matrix for 2–3 stars; TPoint-style least squares for N points.
- Catalogs: Yale BSC, Hipparcos, OpenNGC (CC-BY-SA), Messier, HYG database.
  ~12–16 B/record → all fit in 1–2 MB QSPI flash.

## Electrical summary (details in 10-hardware)
- **Discovery (old, no WiFi, MC006):** mount RJ-12 HC port = **single-wire
  half-duplex TTL** 9600 (+12 V on the same connector; level 3.3/5 V
  unverified — measure). Never apply RS-232 levels. USART HDSEL + FT pin /
  BSS138. See [connection guide](../10-hardware/connection-guide.md).
- **CEM25P:** RS-232 on the **8408 hand controller's RJ-9** (none on mount
  body), 9600, MAX3232; iOptron Command Language **v2.5** (not v3.x); ST-4
  port on RA unit. Query `:MountInfo#` → `0025`.
- **ST-4 out:** 4× PC817 / open-drain; RJ12: 1 NC, 2 GND, 3 RA+, 4 Dec+,
  5 Dec−, 6 RA− (verify per mount).
- **Power:** 12 V (11–15 V) 5.5/2.1 jack, P-FET reverse protection, TVS,
  polyfuse, sync buck (TPS62933/LMR33630). Budget 300–500 mA @ 3.3 V for ESP32
  TX peaks. Separate 5 V/3 A if a Pi is added.
- **GPS** (u-blox M8/M10, NMEA + PPS) or take time/location from phone.
  **RTC** internal + VBAT or DS3231. **IMU/mag** (BNO085, ICM-42688 + LIS3MDL)
  for coarse alignment: alt ~0.5°, az only a few ° near steel/motors.

## Recommended (staged) — preliminary

**Stage 1 — mount brain, no camera**
- **STM32** (G4/H5, or H7 for DP FPU + headroom) on FreeRTOS: Discovery TTL
  serial, CEM25P RS-232 via MAX3232, ST-4 optos, TMC2209 focuser, GPS+PPS, RTC,
  IMU, tracking math, pointing model.
- **ESP32-S3** on ESP-IDF: WiFi AP+STA, WebSocket JSON API, LX200 4030, Alpaca
  + discovery, mDNS, BLE provisioning, optional SynScan UDP emulation.
- Link: framed UART ~2 Mbaud.
- Plate solving offloaded to phone/PC.
- Honest note: a lone ESP32-S3 could do stage 1 (OnStepX proves it); the STM32
  earns its place by deterministic timing, more UARTs/timers, and project intent.

**Stage 2 — on-device solving & guiding (pick one)**
- **G (lower risk):** add Raspberry Pi Zero 2 W / CM4 / CM5 + CSI IMX462/IMX296
  and USB for ZWO; cedar-detect + cedar-solve (PiFinder-proven), optional
  PHD2/INDI. Costs: 20–40 s boot, SD corruption risk (read-only root), 1–3 W.
- **E (most embedded):** STM32N6 + MIPI IMX462 finder camera; on-chip detection,
  centroids, HFR, narrow-FOV solver from OctoSPI DB. Instant-on, low power; but
  we write the solver and tune ISP for night.

| | B ESP32-S3 | Stage 1 | G + Pi | E STM32N6 |
|---|---|---|---|---|
| Core BOM `[estimate]` | $5–8 | $12–20 | $35–80 | $25–40 + sensor |
| Plate solve on device | no | no (phone) | any FOV | narrow FOV, custom |
| ZWO/USB cams | no | no | yes | no |
| Boot / power | instant / < 0.5 W | instant / < 0.7 W | 20–40 s / 1–3 W | instant / ~1 W |
| Firmware risk | low | low–med | medium | high |

## Open questions to settle with hardware
1. Discovery hand-controller port: 3.3 vs 5 V, simplex vs half-duplex, direct
   motor protocol? → scope + logic analyzer.
2. CEM25P exact ports (USB?) and command-language version (`:MountInfo#`).
3. tetra3/cedar DB size for a single-FOV mag-6.5 build → generate on PC.
4. Safari 2026 behaviour for HTTPS page → LAN HTTP fetch.
5. Read in full: Sky-Watcher motor controller command set PDF, ESP-Hosted
   performance doc, PHD2 PPEC docs.
