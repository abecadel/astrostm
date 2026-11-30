# Shopping list (one list, no alternatives)

> Reviewed 2026-11-30 against the [wiring plan](wiring-discovery-esp32s3.md) for the first
> target (Star Discovery). Availability checked 2026-11-30: Kamami and Botland refuse automated
> page loads (HTTP 403), so their stock comes from search-index snapshots; Elektroweb and Morele
> pages were loaded live. Check the cart before paying.

## Kamami
| Qty | Part | Used for | ≈ PLN | Link |
|---|---|---|---|---|
| 1 | Seeed XIAO ESP32S3 | the whole box | 39 | https://kamami.pl/en/xiao/1184486-xiao-esp32s3-esp32-s3-wifi-and-ble-module-board-5906623414963.html |
| 1 | 4-channel bidirectional level shifter | only if the mount's DATA is 5 V | ≈ 10 | https://kamami.pl/en/voltage-converters/234534-logic-level-shifter-4-channel-bidirectional-5906623468836.html |
| 1 | MP1584EN step-down, adjustable | mount 12 V → 5 V | ≈ 5 | https://kamami.pl/en/step-down/1185880-modul-przetwornicy-step-down-08-25v-na-ukladzie-mp1584en-5906623472819.html |
| 5 | 1N5819 Schottky diode (single pieces) | TX line, 5 V and 12 V protection (+2 spare) | 5 × 0.15 | https://kamami.pl/en/schottky-diodes/44819-schottki-diode-1n5819-tht-40v-1a.html |
| 2 | Breadboard 270 points (they clip together) | building it without soldering everything | 2 × ≈ 4 | https://kamami.pl/en/Breadboards/135866-pps0270-5906623433551.html |
| 1 | Jumper wires M-M, 10 cm, 40 pcs | breadboard connections | 5.5 | https://kamami.pl/en/m-m-cables/584966-connecting-cables-m-m-multi-colored-10-cm-40-pcs-5906623461745.html |
| 1 | Jumper wires M-F, 40 pcs | logic-analyzer probes, modules | ≈ 8 | https://kamami.pl/en/m-f-cables/584965-connecting-cables-m-f-multi-colored-10-cm-40-pcs-5906623467877.html |
| 1 | Multimeter UNI-T UT33B+ (skip if you have one) | measuring the mount's port before connecting | 46 | https://kamami.pl/en/mierniki-uniwersalne/579622-ut33b-universal-multimeter-by-uni-t.html |

## Not stocked at Kamami
| Qty | Part | Shop | ≈ PLN | Link |
|---|---|---|---|---|
| 1 | Logic analyzer 8 ch 24 MHz, USB-C (CY7C68013A, PulseView) | Elektroweb | 59.90 | https://elektroweb.pl/pl/analizatory-stanow-logicznych/1115-analizator-stanow-logicznych-8ch-24mhz-usb-c.html |
| 1 | InLine RJ-12 6P6C cable 2 m, straight 1:1, 6 wires (18842) | Morele | 11.82 | https://www.morele.net/inline-kabel-rj12-meski-meski-6p6c-2m-18842-926172/ |

**Total ≈ 190 PLN** (≈ 145 without the multimeter) + delivery from 3 shops.

You also need a **soldering iron and solder**: XIAO and shifter headers, and the cut cable end.

## Removed after review
- **CP2102:** the XIAO's own USB does the same job (USB-serial bridge in firmware).
- **MAX3232 (KAmodRS):** only for the iOptron CEM25P → buy at that step.
- **DC lead with clips:** the box is powered from the mount's Hand Control port; on the bench, from USB-C.

## Availability check (2026-11-30)
| Item | Status | Source |
|---|---|---|
| XIAO ESP32S3 | in stock, 118 pcs, 24 h, 38.51 zł | index snapshot |
| Level shifter (Pololu, 234534) | in stock, 11 pcs, 13.21 zł | index snapshot |
| MP1584 adjustable | available (≈ 50 pcs on a list page), 4.01 zł | index snapshot |
| 1N5819 single | in stock, 26 pcs, 0.15 zł | index snapshot |
| Breadboard 270 | in stock, 174 pcs, 24 h | index snapshot |
| M-M 10 cm 40 pcs | "Available", 5.49 zł | index snapshot |
| M-F 10 cm 40 pcs | in stock, 400 pcs, 24 h | index snapshot |
| UT33B+ | in stock, **1 pc**, 45.71 zł | index snapshot |
| Logic analyzer, Elektroweb | "Dostępne", 57 pcs, ships next day | live page |
| InLine RJ-12 2 m, Morele | buyable ("już jutro"), straight 1:1, 6 wires | live page |

Replaced because unavailable: Botland logic analyzer (withdrawn), 830-point breadboard (out of
stock / 4–6 weeks), black M-M 30 cm wires (4-week wait), 1N5819 10-pack (only 4 left).
