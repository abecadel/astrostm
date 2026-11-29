# Architecture: STM32 box + smartphone compute + static hosting

> Research date 2026-11-29 (CORS checks run live that day). Implements
> [ADR 0001](../90-decisions/0001-platform-constraints.md). `[unverified]` =
> needs on-device test. Supersedes the Pi/backend-centric parts of
> [embedded-options](embedded-options.md) and
> [mcp-integration](../60-companion-app/mcp-integration.md).

## Summary
- **Android Chrome is solved three ways** from an HTTPS GitHub Pages PWA:
  Web Bluetooth, **WebUSB** over OTG/USB-C, and Wi-Fi `ws://192.168.4.1` via
  **Chrome Local Network Access** (Chrome 142+, one-time permission prompt).
- **iOS is the hard platform.** WebKit has no Web Bluetooth, WebUSB, Web Serial
  or LNA, so an HTTPS page can't reach `http://192.168.4.1`. iOS paths:
  1. **hybrid relay popup** served by the box over HTTP + `postMessage` `[prototype first]`
  2. WebBLE Safari extension (iOS 26+) or Bluefy browser (third-party)
  3. **Capacitor wrapper** of the same web code: the only robust option.
- **Box radio: STM32 + ESP32-C3** (BLE 5 + Wi-Fi, ~$2–4). STM32 native USB
  exposes CDC + WebUSB. Covers every transport.
- **MCP can't be pure-static.** Local stdio bridge (npm + MCPB) for Claude
  Desktop/Code; **WebMCP** in the PWA as a progressive extra (Chrome origin
  trial M149–M156); ChatGPT/claude.ai need a remote server → optional
  read-only Cloudflare Worker = explicit exception to "static only".
- Design for **no cross-origin isolation** (no SharedArrayBuffer): WASM SIMD +
  independent Workers is enough.

## 1. Phone ↔ box transports

### Connectivity matrix
| Platform | Transport | Works? | Notes |
|---|---|---|---|
| **Android Chrome / Edge / Samsung** | Web Bluetooth | **✓** | chooser each connect; 5–20 kB/s, plenty for mount control (< 1 kB/s) |
| Android Chrome | **WebUSB** (OTG/USB-C) | **✓** | most reliable; no kernel driver claims CDC on Android |
| Android Chrome | Web Serial (wired) | partial / device-dependent | use WebUSB instead |
| Android Chrome | Wi-Fi `ws://192.168.4.1` via **LNA** | **✓ (142+)** | one-time prompt; private IP literal or `.local`; AP-mode "no internet" handling |
| Android Firefox | any | ✗ | tell users: Chrome |
| **iOS (all browsers = WebKit)** | Web Bluetooth / WebUSB / Web Serial | ✗ | WebKit opposes generic device APIs |
| iOS | Wi-Fi from HTTPS page | ✗ | mixed content, no LNA (WebKit bug 250607 open) `[verify 26.x]` |
| iOS | **Hybrid HTTP relay popup + postMessage** | **probably ✓** `[unverified]` | extra tab must stay alive; incompatible with COOP |
| iOS + WebBLE extension (26+) | BLE via `navigator.webble` shim | ✓ third-party | install app + enable extension |
| iOS Bluefy browser | Web Bluetooth | ✓ third-party | different browser |
| **iOS Capacitor app** | BLE / Wi-Fi sockets | **✓** | App Store ($99/yr); the robust option |
| **Desktop Chrome / Edge** | Web Serial (CDC), WebUSB, BLE, LNA Wi-Fi | **✓ all** | laptop at the scope, MCP bridge |
| Desktop Safari / Firefox | — | ✗ | planning only |

### Details
- **Web Bluetooth:** no control of MTU/interval (OS: Android MTU 247–517,
  iOS ~185); `requestDevice()` needs a gesture; silent reconnect APIs partly
  flagged. Fine for GoTo, 5–10 Hz position, jog (ramping in firmware).
- **WebUSB on STM32:** TinyUSB composite: **CDC-ACM** (desktop, Web Serial,
  INDI/ASCOM) + **vendor interface with BOS WebUSB Platform Capability**
  (`iLandingPage` = Pages URL, ~40 bytes) + **MS OS 2.0** descriptor
  (Windows auto-WinUSB) + DFU/UF2 (firmware update from PWA via WebUSB DFU).
  Prefer crystal-less USB STM32 (G4, G0B1, L4 with CRS). Box self-powered from
  12 V; don't back-feed VBUS.
- **LNA (Chrome):** `fetch(url, {targetAddressSpace:'local'})` exempt from
  mixed content after permission; `new WebSocket('ws://192.168.4.1:81')` exempt
  for private IP literal / `*.local` / `*.localhost` (no option). CORS still
  applies to fetch → device sends `Access-Control-Allow-Origin` or just use
  WebSocket. First request from page context after a user gesture, not from a
  Service Worker. Query with `navigator.permissions.query({name:'local-network'})`.
- **Rejected for HTTPS-to-device:** self-signed HTTPS on ESP32 (cert warnings,
  iOS profile install); public-domain-to-private-IP certs (need per-device
  issuance = backend; shared key breaks CA terms); **Let's Encrypt IP certs (GA
  Jan 2026) only for public IPs**; WebRTC DataChannel via `esp_peer` (manual
  signalling, C3 fit `[unverified]`, research only); WebTransport (no ESP-IDF
  HTTP/3 server).
- **Hybrid relay (iOS):** app does `window.open('http://192.168.4.1/relay.html')`;
  relay opens same-origin `ws://`, forwards via
  `window.opener.postMessage(msg, 'https://<site>')`. Cross-scheme postMessage
  is allowed (validate `event.origin`). BroadcastChannel ✗ (same-origin), HTTP
  iframe ✗ (mixed content). **COOP breaks `opener`**, which is another reason to avoid
  coi-serviceworker. Background tab may throttle → **box must be autonomous**.
  Home-screen app `opener` behaviour `[unverified]`.
- **Serving the whole app from the ESP32 over HTTP:** not a secure context →
  no Service Worker, camera, Wake Lock, orientation. ✗ as main path.
- **Capacitor:** `@capacitor-community/bluetooth-le` mirrors Web Bluetooth
  (drop-in adapter); socket plugins; ATS/cleartext exceptions for `ws://`;
  Play $25 one-time, APK sideload from GitHub Releases.

### One transport abstraction
`Transport { send(frame), onFrame, state }` with adapters
`WebBluetoothTransport`, `WebUsbTransport`, `WebSerialTransport`,
`WebSocketTransport` (LNA), `RelayPopupTransport`, `CapacitorBleTransport`.
Same framed binary protocol on all: **COBS + CRC16 + seq/ack**.

**Fallback order:**
- Android: BLE → USB (if cable) → Wi-Fi LNA.
- iOS: Capacitor BLE → WebBLE/Bluefy → relay popup → planning-only.
- Desktop: Web Serial → WebUSB → BLE → Wi-Fi LNA.
- Safari/Firefox desktop: planning-only (+ MCP bridge / use Chrome).

## 2. Static hosting (GitHub Pages)
- Limits: site ≤ **1 GB**, file ≤ 100 MB, soft **100 GB/month**, deploy via
  Actions (no 10 builds/h cap), 10 min timeout. Pages sends
  `Access-Control-Allow-Origin: *`, `max-age=600`; **no custom headers** (no
  COOP/COEP).
- `coi-serviceworker` can fake isolation, but it needs a reload, all
  cross-origin assets need CORS/CORP, it breaks the relay popup, and it has
  WebKit bugs. **Avoid**; use WASM SIMD (no isolation needed) + multiple Workers.
- **Custom domain early.** Storage, LNA grants and BLE permissions are
  per-origin; changing origin loses users' offline data.
- **Offline at a dark site** (phone on the box's AP has no internet): Workbox
  precache of app shell, WASM, base star catalog (mag 10–11, ~20–60 MB
  `[estimate]`), DSO, constellations, regional LP tiles; runtime-cache viewed
  HiPS tiles + "download sky for offline".

| Data host | CORS | Use |
|---|---|---|
| GitHub Pages | `*` ✓ | app + core catalogs (keep < ~500 MB) |
| GitHub Releases | **✗ no ACAO** (verified) | firmware downloads only, not fetch() |
| **jsDelivr** (npm / gh) | `*` ✓ | versioned immutable data packages, e.g. `@astrostm/catalog-gaia-m11`; chunk files (per-file caps `[unverified]`) |
| **Cloudflare R2** | configurable | 10 GB free, zero egress; use custom domain (r2.dev is rate-limited); static objects = still "no backend" |
| **CDS HiPS** (alasky) | `*` ✓ | DSS/2MASS/Gaia HiPS direct; cache in SW; mirror order 0–3 for offline; fair use + attribution |

**Phone storage:** Chrome ~60% of disk, best-effort LRU unless `persist()`
granted (heuristic). Safari/iOS 17+: 60% (browser) / 15% (other apps),
origin eviction; **ITP 7-day cap applies to Safari tabs, not Home Screen apps**
→ tell iOS users **"Add to Home Screen"**. Use OPFS for big binaries (sync access
handles in Workers), IndexedDB for metadata, show `storage.estimate()`.

## 3. Phone compute
- **WASM SIMD**: Chrome 91+, Safari 16.4+ ✓. Threads need isolation → avoid.
- **WebGPU**: Chrome Android 121+ (Android 12+, supported GPU); **Safari 26
  (iOS/iPadOS/macOS) on by default** (newer iPhones `[unverified]`). WebGL2
  fallback for the sky map.
- **Screen Wake Lock**: Chrome, Safari 16.4+, **fixed for iOS Home Screen apps
  in 18.4**; re-acquire on `visibilitychange`.
- **Background:** JS suspended when screen off/tab hidden; BLE/WS drop on iOS.
  → **Box is autonomous** (tracks, finishes GoTo); phone reconnects idempotently.
- **Plate solver:** port tetra3/cedar-solve logic to Rust/C++ → WASM SIMD in a
  Worker, DB from OPFS; centroiding via WebGPU compute or WASM. **iOS web can't
  set long exposure/ISO** → bright stars only, still enough for a 20–60° FOV
  pattern solve. Details: [phone camera calibration](../40-features/phone-camera-calibration.md).

## 4. Data without a backend (CORS checked live)
| Source | CORS | Terms |
|---|---|---|
| **MET Norway** | `*` ✓ | FAQ allows browser use (Origin identifies the site; generic UA gets 403); obey Expires/If-Modified-Since, ≤ 4 decimals, attribution (NLOD/CC BY) |
| **Open-Meteo** | `*` ✓ | free tier **non-commercial**, < 10k/day; fine for a free OSS app; cloud L/M/H |
| **CelesTrak** | `*` ✓ | refetch ≤ every ~2 h `[verify]`; cache |
| **JPL Horizons** | **✗** (no ACAO, OPTIONS 405) | pre-generate via **GitHub Actions cron** → static JSON; or compute locally (Astronomy Engine MIT, satellite.js) |
| Light pollution | — | pre-generated tiles / **PMTiles** (HTTP range requests work on Pages/R2); licence per dataset |

**GitHub Actions cron** refreshes static JSON (MPC comets, Horizons tables, event
lists). That is a build step, not a server, so the site stays static.

## 5. MCP without a backend
| Option | Clients | Static rule | Verdict |
|---|---|---|---|
| **(a) Local bridge** `npx astrostm-mcp` / `uvx`, **MCPB** bundle | Claude Desktop, Claude Code, Cursor, stdio clients | ✓ (user's laptop) | **primary**. USB serial / BLE (noble) / WS to the box; tools `get_status`, `goto`, `sync`, `stop`, `tonight_recommendations`, `weather_window`, `star_hop`; shares `@astrostm/core` with the PWA |
| **(b) WebMCP** in the PWA (`document.modelContext.registerTool`, feature-detect `navigator.modelContext` too) | Chrome desktop + Gemini in Chrome, DevTools AI, extensions; Claude/ChatGPT consumption not found `[unverified]` | ✓ | **cheap progressive extra**; in-page confirmation for motion |
| (c) Cloudflare Worker remote MCP (free) | claude.ai web/mobile, ChatGPT | ✗ breaks static | optional opt-in, **read-only planning only** |
| (d) Tunnel from bridge | ChatGPT | ✗, exposes the mount | not recommended |
| (e) Pure static | — | — | **impossible** (remote MCP needs a live HTTP endpoint) |

Safety rules from [mcp-integration.md](../60-companion-app/mcp-integration.md)
(Sun avoidance in firmware, two-phase slews, `stop` always) still apply.

## 6. Firmware & hardware
- **BLE GATT:** custom 128-bit service modelled on Nordic UART: `RX`
  (write/WwR), `TX` (notify), optional `STATUS` (5–10 Hz compact struct),
  `INFO` (fw, mount type, protocol version). Advertise name `astrostm-XXXX`;
  own UUIDs (NUS UUIDs collide with other gadgets). Frames ≤ 20 B or fragment;
  throttle notifications.
- **USB:** composite as above, DFU/UF2.
- **Mount side:** STM32 drives the Discovery's single-wire TTL bus
  (protection, open-drain buffer, ESD). Pluggable mount drivers later.

| Radio | BLE | Wi-Fi | iOS Safari zero-install | Verdict |
|---|---|---|---|---|
| **STM32 + ESP32-C3** | BLE 5 | ✓ | relay page | **recommended** |
| STM32 + ESP32-S3 | ✓ | ✓ | relay | if WebRTC/TLS experiments |
| STM32WB55 alone | ✓ | ✗ | ✗ (only WebBLE/Bluefy/Capacitor) | elegant, but no iOS zero-install |
| STM32 + nRF52840 | ✓ | ✗ | ✗ | overkill |

**Minimal box BOM:** STM32G4/G0/F4 board with USB-C · ESP32-C3-MINI-1 on UART
(≥ 921600) + EN/BOOT lines for STM32-driven reflash · mount-bus buffer
(74LVC1T45 / open-drain) + TVS · 12 V in, buck, reverse protection, polyfuse ·
optional red LED, buzzer, I²C header (GPS/RTC optional: phone gives time/location).
No camera, display or compute module.

## 7. Diagram
```
                     GitHub Pages (static HTTPS, custom domain)
                     app shell · WASM (solver, ephemeris) · core catalogs ·
                     LP tiles · prebuilt JSON (Actions cron)
                               |
          +--------------------+---------------------+
   jsDelivr / R2 (CORS *)                 CDS HiPS · MET · Open-Meteo · CelesTrak
   big catalogs, solver DB, LP tiles      (CORS *)
          +--------------------+---------------------+
                               |  Service Worker + OPFS cache
                               v
   +------------- PHONE (PWA, optional Capacitor shell) -----------------+
   | Sky map (WebGPU/WebGL2) | Tonight planner | Star-hop guide          |
   | Camera → centroids (WebGPU/WASM) → solver (WASM SIMD Worker)        |
   |   → alignment model     | WebMCP tools (Chrome, optional)           |
   | Transport: BLE | WebUSB | WebSerial | WS (LNA) | Relay | Capacitor  |
   +------+-----------+-------------+-------------+----------------------+
          | BLE GATT  | USB-C       | Wi-Fi ws:// | Wi-Fi relay popup
          v           v             v             v
   +----------------------------- BOX -----------------------------------+
   | ESP32-C3: BLE peripheral, Wi-Fi AP/STA, WS server, relay.html        |
   |      | UART (COBS + CRC frames)                                      |
   | STM32: USB CDC + WebUSB, mount drivers, autonomous GoTo/tracking,    |
   |        safety limits (Sun, horizon, cable wrap)                      |
   +----------------------------------+-----------------------------------+
                                      | TTL motor bus (SW motor protocol)
                                      v
                     Sky-Watcher Star Discovery 150P (later: other mounts)

   LAPTOP (optional): astrostm-mcp (npx/uvx/MCPB) ↔ USB/BLE/WS ↔ BOX
   OPTIONAL EXCEPTION: Cloudflare Worker read-only planning MCP
```

## Prototype before committing
1. iOS 26 Safari + Home Screen app: does the relay popup keep `opener` and its
   WebSocket while the user is in the main tab?
2. Android: LNA prompt + `ws://192.168.4.1` on an ESP32 AP without internet.
3. WebBLE extension robustness.
4. Discovery motor bus levels (logic analyzer).
5. `navigator.storage.persist()` for installed PWAs per OS.

## Key sources
LNA https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access ·
Chrome 142 https://developer.chrome.com/release-notes/142 · WebKit LNA
https://bugs.webkit.org/show_bug.cgi?id=250607 · WebKit on Web Bluetooth
https://lists.w3.org/Archives/Public/public-web-bluetooth/2024Sep/0002.html ·
WebBLE https://apps.apple.com/app/id6761301368 · Bluefy
https://apps.apple.com/app/id1492822055 · WebUSB
https://developer.chrome.com/docs/capabilities/usb · Android Web Serial
https://groups.google.com/a/chromium.org/g/blink-dev/c/HBJ-uYFvkpM · LE IP certs
https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability · esp_peer
https://components.espressif.com/components/espressif/esp_peer · Capacitor BLE
https://github.com/capacitor-community/bluetooth-le · Pages limits
https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits ·
coi-serviceworker https://github.com/gzuidhof/coi-serviceworker · R2
https://developers.cloudflare.com/r2/pricing/ · storage https://webkit.org/?p=14403 ·
WebGPU https://web.dev/blog/webgpu-supported-major-browsers · Wake Lock
https://caniuse.com/wake-lock · MET FAQ https://docs.api.met.no/doc/FAQ ·
Open-Meteo https://open-meteo.com/en/terms · WebMCP
https://developer.chrome.com/docs/ai/webmcp/imperative-api · MCPB
https://github.com/modelcontextprotocol/mcpb
