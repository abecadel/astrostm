# One order: Kamami (+ 2 small extras)

> Prepared 2026-11-30 from search-engine snapshots of kamami.pl (the shop blocks automated
> fetching). **Check prices and stock in the cart.** Kamami is Seeed's official PL distributor.

## Kamami cart
| # | Qty | Part | Why | ≈ PLN | Link |
|---|---|---|---|---|---|
| 1 | 2 | Seeed XIAO ESP32-C3 | radio (BLE / Wi-Fi / native USB); 2nd is a spare / link-test peer | 2 × 25 | https://kamami.pl/en/esp32/1181119-xiao-esp32c3-esp32-c3-wifi-module-board.html |
| 2 | 1 | STM32F411CEU6 BlackPill (USB-C) | the mount controller (M0 bench) | 40 | https://kamami.pl/en/stm32-development-kits/579167-stm32f411ceu6-blackpill-evaluation-kit-with-stm32f411ceu6-microcontroller-5906623457779.html |
| 3 | 1 | ST-LINK/V2 compatible, type A | flash + debug over SWD | 22 | https://kamami.pl/en/stm32/559856-st-linkv2-compatible.html |
| 4 | 1 | CP2102 USB-UART, USB-C (Waveshare 20644) | sniff / talk to the mount from a laptop | 23 | https://kamami.pl/en/converters-usb-uart-rs232/587417-cp2102-usb-uart-board-type-c-usb-uart-cp2102-converter-with-usb-type-c-connector-5906623422630.html |
| 5 | 1 | 4-channel bidirectional level shifter (BSS138) | 3.3 V ↔ 5 V for the Sky-Watcher MC006 line | ≈ 10 | https://kamami.pl/en/voltage-converters/234534-logic-level-shifter-4-channel-bidirectional-5906623468836.html |
| 6 | 1 | KAmodRS RS-232 ↔ UART (MAX3232, female DB9) | iOptron CEM25P (later) | 16 | https://kamami.pl/en/converters-usb-uart-rs232/178015-kamodrs-voltage-levels-converter-module-with-max3232-rs232-5906623432325.html |
| 7 | 1 | MP1584EN step-down, adjustable 0.8–25 V | 12 V mount supply → 5 V for the box | ≈ 5 | https://kamami.pl/en/step-down/1185880-modul-przetwornicy-step-down-08-25v-na-ukladzie-mp1584en-5906623472819.html |
| 8 | 1 | Female DC 5.5×2.1 lead with clips | bench power input | 4 | https://kamami.pl/en/power-cords/1178212-cable-adapter-with-a-female-dc-55x21mm-connector-and-alligator-clips-5906623441624.html |
| 9 | 4 | RJ-12 6P6C plug | build the mount cable / break-out | 4 × 0.62 | https://kamami.pl/en/other-connectors/106946-rj-12-plug-6-pin-5902186314979.html |
| 10 | 1 | EDC crimping tool 4P–6P | crimp the RJ-12 plugs | ≈ 30 | https://kamami.pl/en/crimping-tools/552710-edc-crimping-tool-for-4p-6p-plugs-5901890000154.html |
| opt | 1 | Seeed XIAO ESP32S3 (8 MB + 8 MB PSRAM) | fallback for TLS/WebRTC, true WebUSB | 39 | https://kamami.pl/en/xiao/1184486-xiao-esp32s3-esp32-s3-wifi-and-ble-module-board-5906623414963.html |

**Kamami subtotal ≈ 200 PLN** (≈ 240 with the S3) + delivery.

## Not sensible at Kamami
| Part | Where | ≈ PLN | Link |
|---|---|---|---|
| Logic analyzer 8 ch 24 MHz (sigrok/PulseView); Kamami only has Saleae (≈ 2,300+) | Botland | ≈ 30–40 | https://botland.store/measuring-instruments-devices/10701-usb-logic-state-analyzer-5904422339296.html (or Allegro: `analizator stanów logicznych 24MHz 8 kanałów`) |
| Ready RJ-12 6P6C 1:1 cable, 2 m (skip if you crimp your own with #9/#10 and 6-core flat cable) | Morele | ≈ 16 | https://www.morele.net/kategoria/kable-teleinformatyczne-140/,,,,,,,,0,,,,1532O170449/1/ |

## Notes
- The **BlackPill on Kamami is not stated to be WeAct**; any F411CEU6 BlackPill with USB-C,
  25 MHz HSE works with our firmware plan. Kamami's own **KAmod BlackPill 411** (≈ 34 PLN,
  pin-compatible) is an alternative: https://kamami.pl/en/stm32-development-kits/1193740-kamod-blackpill-411-plytka-ewaluacyjna-5906623490479.html
- **Set the MP1584 to 5.0 V before connecting anything.**
- RJ-12: all 6 contacts (6P6C), straight 1:1, not a crossed phone cable.
- Before buying the RS-232 board, check its DB9 gender against the CEM25P's 8408 hand-controller cable (later step).
