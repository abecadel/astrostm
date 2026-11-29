# What to buy (Allegro, Poland): ESP32 + M0 bench kit

> Researched 2026-11-29. **Allegro, Botland and Kamami block automated fetching (403)**, so
> listing URLs and prices below come from search-engine snippets of real Allegro pages.
> **Check price and stock before buying.**

## ESP32: buy the **Seeed Studio XIAO ESP32-C3** (≈ 28–32 PLN), ideally 2

Why it fits the plan ([ADR 0001](../90-decisions/0001-platform-constraints.md),
[link test](../../firmware/esp32c3/link-test/README.md)):
- **USB-C goes straight to the C3's native USB-Serial-JTAG** (VID 0x303A, no CH340/CP2102),
  so WebUSB on Android and Web Serial on desktop see the native CDC device, as the link
  test expects.
- **External U.FL antenna included**: good RF, unlike the SuperMini clones.
- Decent regulator and LiPo charger; UART0 on D6/D7 (GPIO21 TX / GPIO20 RX) for the STM32
  link; small (21 × 17.5 mm), castellated pads.

| Board | Native USB to C3 | Antenna | Verdict |
|---|---|---|---|
| **Seeed XIAO ESP32-C3** | ✅ (303A:1001) | ✅ external U.FL | **buy** |
| ESP32-C3 SuperMini clones | ✅ | ⚠ weak/variable chip antenna (known batches fail; workaround: lower TX power or antenna mod); LDO brownouts on 500 mA peaks | cheap spare only, pick "z anteną" |
| Espressif ESP32-C3-DevKitM-1 / DevKitC-02 | ❌ USB goes through a CP210x bridge | ✅ | doesn't meet the native-CDC requirement |
| ESP32-C3-DevKit-RUST-1 | ✅ | ✅ | good official alternative (larger, pricier, IMU onboard) |
| WeAct ESP32-C3 | ✅ (revisions differ) | OK | rare on Allegro |
| LilyGO T-01C3 | ❌ no USB | — | not suitable |

**Second board:** **XIAO ESP32-S3** (8 MB flash + 8 MB PSRAM, ≈ 39–43 PLN). It's the fallback
for TLS/WebRTC experiments and has native USB OTG, so it can be a true TinyUSB WebUSB device.
ESP32-S3-DevKitC-1-N8R8 (≈ 98–130 PLN) is nice but oversized for this.

### Listings (prices unverified)
| Item | Listing (as indexed) | Price seen | URL |
|---|---|---|---|
| **XIAO ESP32-C3** | "Płytka z modułem WiFi Seeedstudio XIAO ESP32C3 4 MB Flash USB-C" | ≈ 27.64–31.68 PLN (ignore odd ≈ 460 PLN offers) | https://allegro.pl/oferta/xiao-esp32c3-plytka-z-modulem-wifi-esp32-c3-13311577182 · product page https://allegro.pl/produkt/plytka-z-modulem-wifi-seeedstudio-xiao-esp32c3-4-mb-flash-usb-c-5e094d6c-50cb-4ef1-94dc-7d79239c1ff9 |
| XIAO ESP32-S3 | "Moduł XIAO ESP32S3 Seeedstudio WiFi/BLE 8 MB Flash" | ≈ 39.15 PLN | https://allegro.pl/oferta/xiao-esp32s3-plytka-z-modulem-wifi-i-ble-esp32-s3-13746123888 |
| SuperMini + antenna (spare) | "ESP32-C3 Super Mini … USB-C zlutowany + antena" | ≈ 39.90 PLN | https://allegro.pl/oferta/esp32-c3-super-mini-wifi-bluetooth-5-0-risc-v-usb-c-zlutowany-antena-17485044731 |
| C3 DevKit-RUST-1 | "ESP32-C3-DevKit-RUST-1 - płytka deweloperska…" | — | https://allegro.pl/produkt/esp32-c3-devkit-rust-1-plytka-deweloperska-z-modulem-wifi-esp32-c3-879ceeed-1d15-4f01-a0dc-705f4bd4649f |

Shop references: Kamami ≈ 25 PLN gross
(https://kamami.pl/en/esp32/1181119-xiao-esp32c3-esp32-c3-wifi-module-board.html), Botland
≈ 26–30 PLN (https://botland.store/xiao/21859-seeed-xiao-esp32-c3-wifibluetooth-seeedstudio-113991054.html).

**Allegro searches:** `XIAO ESP32C3` · `Seeed XIAO ESP32-C3` · `XIAO ESP32S3`

## Rest of the M0 bench kit

| Item | Search on Allegro | ≈ PLN | Example | Watch out |
|---|---|---|---|---|
| WeAct Black Pill STM32F411CEU6 (USB-C) | `WeAct BlackPill STM32F411CEU6` | 29–55 | https://allegro.pl/oferta/plytka-blackpill-z-mikrokontrolerem-stm32f411ceu6-13354754303 | WeAct logo, V3.x; some listings openly sell a **clone MCU**. USB DFU can be finicky, so use SWD |
| ST-Link V2 clone | `ST-Link V2 mini programator` | 13–43 | https://allegro.pl/oferta/programator-st-link-v2-do-stm32-i-stm8-debugger-jtag-swim-usb-przewody-11778893247 | CKS32/APM32 inside; CubeProgrammer may refuse firmware updates; OpenOCD/stlink fine; power the target separately |
| Logic analyzer 24 MHz 8 ch | `analizator stanów logicznych 24MHz 8 kanałów` | 27–40 | https://allegro.pl/oferta/analizator-stanow-logicznych-saleae-8-kan-24mhz-7108789608 | CY7C68013A + **fx2lafw / PulseView**; don't use Saleae software; inputs unprotected |
| CP2102 USB-TTL 3.3/5 V | `CP2102 konwerter USB UART 3.3V 5V` | 8–15 | https://allegro.pl/oferta/cp2102-konwerter-usb-uart-3-3-5v-arduino-6146999987 | jumper often switches VCC only, so measure TX level |
| RJ-12 6P6C screw adapter | `adapter RJ12 zacisk śrubowy 6 pin` | 15–33 | https://allegro.pl/produkt/wtyk-telefoniczny-rj12-6p6c-1326c82d-8632-4306-be84-f85a6fbeab6e | male/female; **all 6 contacts** (many are 6P4C). Cheaper: `gniazdo RJ12 6P6C do druku` on perfboard |
| RJ-12 6P6C cable | `kabel RJ12 6P6C 1:1 2m` | 4–11 | https://allegro.pl/listing?string=kabel+rj12+rj12 | **6-wire, straight 1:1**, not cross |
| BSS138 level shifter 4 ch | `konwerter poziomów logicznych BSS138 4 kanały` | 4–8 | https://allegro.pl/oferta/konwerter-poziomow-logicznych-dwukierunkowy-4-kan-8231933322 | **not TXS0108E** |
| MAX3232 RS-232 module | `MAX3232 RS232 TTL DB9` | 6–10 | https://allegro.pl/oferta/konwerter-max3232-rs232-ttl-gniazdo-db9z-arduino-10852716176 | MAX**3**232 (3.3 V), not MAX232 |
| MP1584EN buck | `przetwornica step-down MP1584EN` | 4–10 | https://allegro.pl/oferta/przetwornica-mini-step-down-mp1584-0-8-20v-3a-fv-7295915615 | set voltage **before** connecting; ~1.5–2 A realistic |
| 5.5×2.1 DC pigtail | `gniazdo DC 5.5x2.1 z przewodem` | 2–6 | https://allegro.pl/oferta/wtyk-dc-5-5x2-1-z-przewodem-150cm-czarny-22awg-7336532716 | centre-positive; add reverse-polarity protection |

## Total
| Group | ≈ PLN |
|---|---|
| XIAO ESP32-C3 (×1; ×2 +30) | 30 |
| XIAO ESP32-S3 (fallback) | 40 |
| Black Pill F411 | 35 |
| ST-Link V2 clone | 20 |
| Logic analyzer | 32 |
| CP2102 | 12 |
| RJ-12 adapter + cable | 25 |
| BSS138 + MAX3232 + MP1584 + DC jack | 25 |
| **Parts** | **≈ 220** (≈ 180 without the S3) |
| Delivery | 0–70 (Allegro Smart / one multi-item seller like msalamon, Kamami, Botland) |
| **Total** | **≈ 220–290, realistically ≈ 250 PLN** |

Not verified: live prices/stock, sellers, delivery costs, XIAO C3 regulator part, WeAct C3
USB connector revision.
