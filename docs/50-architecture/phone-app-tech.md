# Phone app technology: PWA vs native

> Research date 2026-11. See also the embedded architecture notes in this folder.

## What existing products use
- **Native**: ASIAIR, Seestar, DWARF, SynScan Pro, SkyPortal, StarSense
  Explorer, SkySafari, Stellarium Mobile, StellarMate.
- **Device-served web UI**: INDI Web Manager, OnStep Smart Web Server, INDIGO
  control panel, PiFinder, ASCOM Remote. None is a polished installable PWA.
- No commercial telescope-control PWA found. Native wins on raw TCP/UDP, BLE,
  background WiFi handling and image decoding.

## Browser API support (late 2026)

| API | Android Chrome | Desktop Chrome/Edge | iOS (all browsers = WebKit) |
|---|---|---|---|
| Web Bluetooth | ✓ | ✓ | **✗ "not supported, no plan"** (workarounds: Bluefy/WebBLE browsers, iOSWebBLE extension on iOS 26+) |
| Web Serial | Bluetooth RFCOMM only (2025), not USB, not WebView | ✓ (incl. BT RFCOMM since Chrome 117) | ✗ |
| WebSocket / fetch | ✓ | ✓ | ✓ |

Sources: https://raw.githubusercontent.com/whatwg/bluetooth/main/implementation-status.md ,
https://developer.chrome.com/blog/serial-over-bluetooth

**Consequence:** a cross-platform PWA can only reach the device over
**HTTP/WebSocket (WiFi)**. BLE from a web app is Android/desktop-only.

## The secure-context trap
- Service workers / installability need a secure context. `https://` or
  `localhost` qualify; `http://192.168.4.1` does **not**.
- A PWA hosted on HTTPS (e.g. GitHub Pages) cannot open `ws://192.168.4.1`
  (mixed content). Can't get a public TLS cert for a LAN IP easily.
- Options:
  1. **Serve the UI from the device over plain HTTP** — works everywhere, no
     offline install / service worker (fine: you're connected to the device
     anyway). Like OnStep SWS.
  2. **Native wrapper (Capacitor / Flutter)** — same web code, plus BLE, UDP
     discovery, mDNS, background tasks, camera + on-device plate solving.
  3. Self-signed cert on device — painful UX (warnings), not recommended.
  4. Public HTTPS-hosted PWA calling the LAN device — Chrome 142+ *Local
     Network Access* permission prompt allows it (and exempts permitted
     private-IP/`.local` requests from mixed-content blocking). Chrome only;
     Safari likely blocks `http://` from `https://` `[unverified 2026]`.
  5. Public-domain-to-private-IP cert trick (plex.direct style) — fragile in AP
     mode without internet; router DNS-rebind protection can break it.
- iOS native apps need `NSLocalNetworkUsageDescription` + Bonjour service types
  to reach LAN devices.
- Captive portal in AP mode is useful for first-run setup; keep it minimal
  (iOS captive mini-browser is restricted).

## Interop protocols (third-party clients for free)
- **ASCOM Alpaca** — HTTP REST/JSON; discovery: UDP broadcast
  `alpacadiscovery1` to port **32227**, reply `{"AlpacaPort": n}`. Gives NINA,
  SGP, Voyager, Stellarium desktop, ASCOM Remote.
  https://ascom-standards.org/AlpacaDeveloper/ASCOMAlpacaAPIReference.html
- **LX200 over TCP 4030** — SkySafari Plus/Pro, Stellarium Mobile Plus, INDI
  LX200/OnStep drivers, ASIAIR. AlpacaScope bridges Alpaca↔SkySafari.
- **SynScan UDP 11880** — SynScan Pro app, ASIAIR, others.
- **mDNS** `astrostm.local`.

## Preliminary recommendation
Phase 1: device-served web UI (HTTP + WebSocket JSON) — zero install, works on
iOS/Android/desktop. Phase 2: wrap the same UI in Capacitor for BLE, discovery,
phone-camera plate solving, background. Always also expose LX200 + Alpaca.
Web Serial (desktop Chrome) for firmware flashing/config via ESP Web Tools.
