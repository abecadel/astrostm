# ESP32-C3 link-test firmware (bench tool)

Echo firmware used with the app's **Link test** page (`/tools/link/`) during
milestone M0, before the STM32 box exists. It echoes every byte back over:

| Transport | How to connect from the app |
|---|---|
| BLE (custom service, see `packages/protocol/src/ids.ts`) | "Bluetooth" (Android/desktop Chrome; iOS via WebBLE/Bluefy) |
| USB-Serial-JTAG (CDC) | "USB cable (WebUSB)" on Android Chrome, "Web Serial" on desktop |
| Wi-Fi AP `astrostm-XXXX` / `astrostm1`, WebSocket `ws://192.168.4.1:81/` | "Wi-Fi WebSocket" (Chrome 142+ asks for local-network permission) |
| `http://192.168.4.1/relay.html` | "Wi-Fi relay (iOS)" |

## Build
Arduino IDE 2 or `arduino-cli`:
1. Install the **esp32** core (3.x) and the **WebSockets** library (Links2004).
2. Board **ESP32C3 Dev Module** (or XIAO_ESP32C3); **USB CDC On Boot: Enabled**.
3. Flash `link-test.ino`.

`relay.html` is embedded into the sketch; if you edit it, re-paste it into
`RELAY_HTML` (or regenerate). Allowed app origins are listed in `relay.html`.

> Status: written without hardware, **not yet compiled or flashed**. Production
> box firmware will be ESP-IDF/C on the ESP32-C3 + STM32Cube/C on the STM32
> (see ADR 0002); this sketch is deliberately throwaway.
