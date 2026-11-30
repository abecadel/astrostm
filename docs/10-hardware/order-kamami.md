# Shopping list (one list, no alternatives)

> Updated 2026-11-30 for [ADR 0004](../90-decisions/0004-single-chip-esp32-s3.md): one ESP32-S3,
> no STM32. Prices from search-engine snapshots; check them in the cart.

## Kamami
| Qty | Part | ≈ PLN | Link |
|---|---|---|---|
| 1 | Seeed XIAO ESP32S3 (the whole box: Wi-Fi, BLE, USB, mount control) | 39 | https://kamami.pl/en/xiao/1184486-xiao-esp32s3-esp32-s3-wifi-and-ble-module-board-5906623414963.html |
| 1 | 4-channel bidirectional logic level shifter | ≈ 10 | https://kamami.pl/en/voltage-converters/234534-logic-level-shifter-4-channel-bidirectional-5906623468836.html |
| 1 | KAmodRS RS-232 ↔ UART (MAX3232, DB9) | 16 | https://kamami.pl/en/converters-usb-uart-rs232/178015-kamodrs-voltage-levels-converter-module-with-max3232-rs232-5906623432325.html |
| 1 | MP1584EN step-down, adjustable 0.8–25 V | ≈ 5 | https://kamami.pl/en/step-down/1185880-modul-przetwornicy-step-down-08-25v-na-ukladzie-mp1584en-5906623472819.html |
| 1 | Female DC 5.5×2.1 lead with clips | 4 | https://kamami.pl/en/power-cords/1178212-cable-adapter-with-a-female-dc-55x21mm-connector-and-alligator-clips-5906623441624.html |
| 1 | CP2102 USB-UART, USB-C (Waveshare 20644) | 23 | https://kamami.pl/en/converters-usb-uart-rs232/587417-cp2102-usb-uart-board-type-c-usb-uart-cp2102-converter-with-usb-type-c-connector-5906623422630.html |

Kamami ≈ 97 PLN.

## Not stocked at Kamami
| Qty | Part | Shop | ≈ PLN | Link |
|---|---|---|---|---|
| 1 | USB logic analyzer 8 ch 24 MHz | Botland | 35 | https://botland.store/measuring-instruments-devices/10701-usb-logic-state-analyzer-5904422339296.html |
| 1 | RJ-12 6P6C straight cable 2 m (MicroConnect) | Morele | 16 | https://www.morele.net/kategoria/kable-teleinformatyczne-140/,,,,,,,,0,,,,1532O170449/1/ |

**Total ≈ 150 PLN + delivery.**

## Notes
- RJ-12 cable: one end into the mount's motor-board port; cut the other end and solder its
  wires to the box.
- Set the MP1584 to 5.0 V before connecting anything.
- The XIAO ESP32S3 flashes and debugs over its own USB-C (built-in USB-JTAG): no programmer needed.
