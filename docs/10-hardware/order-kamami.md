# Shopping list (one list, no alternatives)

> Reviewed 2026-11-30 against the [wiring plan](wiring-discovery-esp32s3.md) for the first
> target (Star Discovery). Prices from search-engine snapshots; check them in the cart.

## Kamami
| Qty | Part | Used for | ≈ PLN | Link |
|---|---|---|---|---|
| 1 | Seeed XIAO ESP32S3 | the whole box | 39 | https://kamami.pl/en/xiao/1184486-xiao-esp32s3-esp32-s3-wifi-and-ble-module-board-5906623414963.html |
| 1 | 4-channel bidirectional level shifter | only if the mount's DATA is 5 V | ≈ 10 | https://kamami.pl/en/voltage-converters/234534-logic-level-shifter-4-channel-bidirectional-5906623468836.html |
| 1 | MP1584EN step-down, adjustable | mount 12 V → 5 V | ≈ 5 | https://kamami.pl/en/step-down/1185880-modul-przetwornicy-step-down-08-25v-na-ukladzie-mp1584en-5906623472819.html |
| 1 | 1N5819 Schottky diode, 10 pcs | TX line, 5 V and 12 V protection | 2 | https://kamami.pl/en/schottky-diodes/1187767-schottki-diode-1n5819-tht-40v-1a-10-pcs-5906623484713.html |
| 1 | Breadboard 830 points | building it without soldering everything | 8 | https://kamami.pl/en/Breadboards/135869-pps0830-5906623466481.html |
| 1 | Jumper wires M-M, 10 pcs | breadboard connections | ≈ 6 | https://kamami.pl/przewody-m-m/1183996-przewody-polaczeniowe-m-m-czarne-30-cm-do-plytek-stykowych-10-szt-5906623495146.html |
| 1 | Jumper wires M-F, 40 pcs | logic-analyzer probes, modules | ≈ 8 | https://kamami.pl/en/m-f-cables/584965-connecting-cables-m-f-multi-colored-10-cm-40-pcs-5906623467877.html |
| 1 | Multimeter UNI-T UT33B+ (skip if you have one) | measuring the mount's port before connecting | 46 | https://kamami.pl/en/mierniki-uniwersalne/579622-ut33b-universal-multimeter-by-uni-t.html |

## Not stocked at Kamami
| Qty | Part | Shop | ≈ PLN | Link |
|---|---|---|---|---|
| 1 | USB logic analyzer 8 ch 24 MHz | Botland | 35 | https://botland.store/measuring-instruments-devices/10701-usb-logic-state-analyzer-5904422339296.html |
| 1 | RJ-12 6P6C straight cable 2 m (MicroConnect) | Morele | 16 | https://www.morele.net/kategoria/kable-teleinformatyczne-140/,,,,,,,,0,,,,1532O170449/1/ |

**Total ≈ 175 PLN** (≈ 130 without the multimeter) + delivery.

You also need a **soldering iron and solder**: XIAO and shifter headers, and the cut cable end.

## Removed after review
- **CP2102:** the XIAO's own USB does the same job (USB-serial bridge in firmware).
- **MAX3232 (KAmodRS):** only for the iOptron CEM25P → buy at that step.
- **DC lead with clips:** the box is powered from the mount's Hand Control port; on the bench, from USB-C.
