# Proposed plan

> **Update 2026-11-30:** the box is now a single **ESP32-S3** (no STM32): see [ADR 0004](../90-decisions/0004-single-chip-esp32-s3.md) and the current [shopping list](../10-hardware/order-kamami.md). STM32 parts below are kept for history.

> Status: **proposal for review** (2026-11-29). Built on
> [ADR 0001](../90-decisions/0001-platform-constraints.md): **STM32 box +
> smartphone compute + static hosting (GitHub Pages)**. First target: **old
> Sky-Watcher Star Discovery 150P**, then many mount types.

## 1. The system in one picture

```
 GitHub Pages (static)          Phone (PWA → later Capacitor wrapper)
 ─────────────────────          ─────────────────────────────────────────────
 app, WASM solver, catalogs ──► Sky map (home) · Tonight · Calendar · Log
 Actions cron → static JSON     Astro core (Astronomy Engine/ERFA, TS)
 (ephemerides, comets, events)  Pointing model fit · plate solver (Rust→WASM)
 jsDelivr/R2 + CDS HiPS         Camera FrameSource · star-hop router
                                Transport: BLE | WebUSB | WS(LNA) | relay
                                         │
                                         ▼  framed RPC (COBS + CRC)
                                ┌──────── astrostm box ────────┐
                                │ ESP32-C3: BLE + Wi-Fi, bridge│
                                │ STM32: USB CDC+WebUSB,       │
                                │  mount drivers, autonomous   │
                                │  GoTo/tracking with uploaded │
                                │  pointing model, safety      │
                                │  limits (Sun, horizon, wrap) │
                                └──────────────┬───────────────┘
                                               ▼ single-wire TTL motor bus
                                     Star Discovery 150P (MC006)
```

**Who does what:**
- **Phone:** everything heavy and smart. That covers the UI, sky map,
  planning, plate solving, pointing-model fitting, star-hop routing and image
  analysis.
- **Box:** real-time and safety work. It talks to the mount bus, runs
  tracking and GoTo autonomously, enforces limits, and bridges Wi-Fi mounts.
  It must keep working when the phone sleeps.
- **Static site:** distribution and data. That covers the app, WASM, catalogs,
  pre-built JSON, and the offline cache via a Service Worker.

Details:
- [static-phone-architecture](../50-architecture/static-phone-architecture.md)
- [mount-families](../20-protocols/mount-families.md)
- [phone-camera-calibration](../40-features/phone-camera-calibration.md)
- [sky-map](../60-companion-app/sky-map.md)

## 2. The smart experience for the Discovery (target user flow)

1. **Open the app** at `astrostm.<domain>`. It works offline once installed.
   It asks where you are and shows tonight's conditions and suggested targets
   on the **sky map**.
2. **Connect** over BLE (Android), a USB cable (Android/desktop), or Wi-Fi
   (Android via LNA, iOS via the relay popup or the native app later).
3. **Level:** a bubble readout on the phone.
4. **North:** a compass reading with declination added (+6–7°E in Poland),
   using the SynScan-style "North Level".
5. **Auto-align:**
   - The phone sits in a finder-shoe cradle.
   - The box slews to 3–6 points.
   - The phone plate-solves at each point.
   - The phone fits the alt-az model and shows "tripod 0.4° low NE, RMS 0.12°".
   - **No camera?** Use a 2–3-star alignment by eyepiece centring.
6. **Tap a target** on the map → GoTo, always with the same final approach
   direction to take up backlash → **solve-and-recenter** to under 0.1°.
7. **Observe:** an eyepiece "Street View" preview, tips, and the log. Not
   connected, or on a non-GoTo scope? Use **star-hop directions** or push-to
   instead.
8. **Optional calibration helpers:**
   - backlash measurement (fed into the box);
   - collimation assistant (phone at the focuser);
   - horizon sweep;
   - sky-quality index.

## 3. Milestones

Each milestone ends with something usable on the real telescope.

### M0: Bench & de-risk (≈ 2–3 weeks, can start now)
| Task | Output |
|---|---|
| Buy the M0 kit (§5) | parts on the bench |
| **Measure the Discovery HC port**: pinout, 3.3 V vs 5 V, DROP line; sniff SynScan traffic with a logic analyzer | the verified pinout replaces the `[unverified]` entries in the [connection guide](../10-hardware/connection-guide.md) |
| Record `:e1 :a1 :a2 :b1 :g1` replies (mount code, CPR, timer) | a firmware constants file |
| **Camera diagnostics page** on GitHub Pages: dump `getCapabilities()`, try manual exposure/focus, stack frames, count stars | decides web-first vs native camera on Android; confirms iOS needs native |
| **Transport spike page**: Web Bluetooth echo, WebUSB echo, LNA `ws://`, iOS relay popup against an ESP32-C3 dev board | the connectivity matrix verified on our phones |
| Repo scaffolding + CI (§4) | builds green, Pages deploys |

### M1: "It talks to the Discovery" (≈ 3–4 weeks)
- **STM32 firmware:**
  - half-duplex Sky-Watcher motor driver (USART HDSEL + DROP);
  - axis state machine (stop → mode → target → start, poll);
  - jog, GoTo by axis counts, stop.
  - **Safety:** an always-available stop and a motion watchdog.
- **Link:** framed RPC over USB (CDC + WebUSB) first, then BLE through the
  ESP32-C3.
- **App:** connect, live axis readout, a jog pad with rates, stop.
- *Done when:* the phone moves the Discovery and reads its position with the
  hand controller unplugged.

### M2: "Smart mount without a camera" (≈ 4–6 weeks)
- **Astro core in TypeScript:** time, site, coordinate transforms,
  refraction, Sun/Moon/planets, and catalogs (BSC, Messier, OpenNGC subset).
- **Alignment:** North Level, 1/2/3-star by eyepiece centring, and the
  pointing-model fit (IA, IE, AN, AW, CA, NPAE) on the phone.
- **Model upload:** the phone sends the model coefficients and the site/time
  to the box. The box does **autonomous alt-az tracking** (rate updates every
  1–2 s) and GoTo.
- **Box-enforced limits:**
  - Sun-avoidance cone;
  - horizon mask;
  - cable wrap;
  - zenith keyhole.
- **Backlash:** a final-approach setting and a manual backlash wizard.
- **App:** a simple list-based target picker plus a basic Tonight card.
- *Done when:* a 2-star alignment followed by GoTo M13 lands it in the 25 mm
  eyepiece, and tracking holds it.

### M3: "The phone calibrates it" (≈ 4–6 weeks)
- A 3D-printed finder-shoe phone cradle (STL in `hardware/`).
- `FrameSource` over getUserMedia, star extractor in WASM, **tetra3rs →
  WASM** (or a cedar-solve port), and a wide-field database (20–70°, mag ≤ 6).
- Boresight calibration, **auto-align** from 3–6 solves, and **solve-and-
  recenter** after GoTo.
- Backlash measured from star motion, then pushed to the box.
- *Done when:* one-button alignment ends with the target in the 10 mm
  eyepiece on Android.

### M4: "Google Maps of the sky" MVP (≈ 8–12 weeks, can overlap M3)
- **Native-ish renderer:**
  - Flutter or WebGL/WebGPU in TS. Decide in M0 with a 50k stars + 64 tiles
    at 60 fps stress test.
  - Content: stars to mag 11, DSOs, constellation lines, grids.
  - Our own **HiPS loader** (DSS2 is fine while the app is free/OSS), with the
    survey layer crossfading into the chart.
- Live telescope reticle, tap → GoTo, Polish and English search, time slider,
  horizon, red mode, deep links.
- Tonight recommendations as pins; a basic calendar (moon phases, meteor
  showers, ISS).
- Offline Allsky pack plus a base catalog via the Service Worker.

### M5: More mounts (ongoing, by tier)
1. **CEM25P:** iOptron v2.5 over RS-232 (MAX3232); pulse guiding.
2. **Other Sky-Watcher mounts:**
   - EQ via EQDIR wired;
   - AZ-GTi, Virtuoso and **Wave** via the ESP32 UDP 11880 bridge;
   - EQ geometry and meridian handling.
3. **LX200 engine + dialects:** **ZWO AM3/5/7**, **OnStep** (WarpAstron,
   Juwei, NYX), Meade.
4. **Push-to for non-GoTo scopes:**
   - encoder inputs plus Tangent/BBox emulation;
   - phone-IMU mode;
   - camera push-to, which reuses M3.
5. Celestron NexStar HC protocol; iOptron v3.10 (CEM26/40, HAE/HEM).
6. Box "server personalities": LX200 on :4030 and Tangent, so SkySafari and
   Stellarium can use the box too.

### M6: iOS & native camera (≈ 4–6 weeks)
- Capacitor shell over the same web build: BLE plugin, Wi-Fi sockets.
- A **custom camera plugin** (AVFoundation / Camera2): focus lock, 0.5–1 s+
  exposure, ISO, optional RAW.
- TestFlight / Play internal testing; an APK on GitHub Releases.

### M7: Delighters (pick by appetite)
- **Star-hop "Directions"** (A* over finder/eyepiece-sized hops, checked live
  against the encoders). This is the flagship.
- Eyepiece "Street View" render, camera framing, mosaics, the field-rotation
  sweep.
- **Collimation assistant** (Cheshire circle detection, then donut analysis).
- Afocal Moon/planet live stacking (WebGPU).
- **MCP:**
  - a local bridge (`npx astrostm-mcp` + an MCPB bundle) for Claude Desktop
    and Claude Code;
  - **WebMCP** tools in the PWA (Chrome);
  - an optional read-only Cloudflare Worker for ChatGPT and claude.ai. That
    one breaks the "static only" rule, so it needs your OK.
- Satellites "crossing your frame", the Earth dark-site map, observing
  programs.

**Rough total to an "excellent Discovery experience" (M0–M4):**
- about 5–7 months for one developer part-time, estimated very roughly.
- M1–M2 alone already beat the stock SynScan hand controller: phone UI,
  model-based pointing, sky map lite.

## 4. Repository layout (proposal)

```
astrostm/
├─ docs/                    knowledge base (this)
├─ firmware/
│  ├─ stm32/                C, STM32Cube HAL + FreeRTOS + TinyUSB (CDC+WebUSB)
│  │   └─ drivers/          skywatcher_motor, ioptron_v25, lx200, tangent, …
│  └─ esp32c3/              ESP-IDF: BLE GATT, Wi-Fi AP/STA, WS server, relay.html,
│                           UDP/TCP bridge for Wi-Fi mounts
├─ protocol/                RPC schema (one source → C + TS codegen), COBS/CRC
├─ packages/
│  ├─ core/                 TS: astro math, catalogs, pointing model, mount API
│  ├─ solver/               Rust → WASM plate solver + star extractor
│  └─ mcp-bridge/           Node stdio MCP server (later)
├─ app/                     PWA (Vite + TS), deploys to GitHub Pages
├─ data/                    catalog build scripts (Python), Actions cron jobs
└─ hardware/                wiring diagrams, 3D-printed cradle STLs, later KiCad
```

- **Firmware language:** C (STM32Cube + FreeRTOS + TinyUSB) is recommended as
  the lowest-risk option, with TinyUSB's ready WebUSB example. Rust Embassy is
  the alternative. Decision pending.
- **App:** TypeScript + Vite, no heavy framework, or a light one (Svelte/Preact).
  The sky-map renderer choice is made in the M0 stress test.
- **One protocol definition** generates the C and TS code, so the box and the
  app can't drift.

## 5. What to buy first (M0 kit, ≈ €60–90 / ≈ 250 PLN)

> Concrete Allegro listings and the ESP32 choice (**Seeed XIAO ESP32-C3**): [shopping-allegro.md](../10-hardware/shopping-allegro.md).

Because the phone does the heavy work, the STM32 can be small.

| Item | Suggestion | ~€ |
|---|---|---|
| STM32 board with native USB-C | **WeAct Black Pill STM32F411CEU6** (FT pins, USB-C), or a WeAct STM32G474 core board (crystal-less USB) | 5–12 |
| Radio | **ESP32-C3** dev board (XIAO ESP32-C3 or SuperMini) | 4–8 |
| Debug probe | ST-Link V2 clone (or V3MINIE) | 3–15 |
| Logic analyzer | 24 MHz 8-ch fx2lafw clone + PulseView | 8–12 |
| USB-TTL adapter | CP2102/FT232 with 3.3/5 V jumper | 3–6 |
| Discovery cabling | RJ-12 6P6C breakout / tap + crimp tool + plugs | 10–20 |
| Level shifting | BSS138 4-ch module, 4.7 kΩ, BAT54 | 2–4 |
| CEM25P link (for M5) | MAX3232 3.3 V module + 4P4C cord | 3–6 |
| Power | MP1584 buck (12→5 V), PTC fuse, SMBJ15A, 5.5×2.1 jacks, Y-splitter | 5–10 |
| Multimeter | if you don't have one | 15–30 |
| Phone cradle | 3D print (or a cheap finder-shoe phone clamp to start) | 0–15 |
| Optional | NexYZ-type afocal clamp (collimation/afocal tests) | ~60 |

Full options: [bom.md](../10-hardware/bom.md). The H7 / Pi / camera variants are no
longer needed under ADR 0001.

## 6. Decisions needed from you

| # | Decision | Recommendation |
|---|---|---|
| 1 | **License** | MIT or Apache-2.0 (keeps permissive reuse; avoid copying GPL code). Choose GPL-3 only if you want to fork OnStepX / embed Aladin Lite. |
| 2 | Firmware language | **C + STM32Cube + FreeRTOS + TinyUSB** (or Rust Embassy) |
| 3 | App stack | TS + Vite PWA, renderer decided by the M0 stress test |
| 4 | Custom domain for Pages | yes, decide before first users (storage and permissions are per-origin) |
| 5 | iOS priority | Android-first; iOS via relay → Capacitor in M6 |
| 6 | Allow one tiny serverless exception later (read-only MCP for ChatGPT/claude.ai)? | defer to M7 |
| 7 | Commercial intent ever? | affects DSS imagery, Open-Meteo, Cedar-Detect, Falchi data |

## 7. Facts I still need from you / the hardware
- The SynScan hand controller version (Utility → Show Info) and a photo of
  the mount's RJ sockets.
- The phones you'll use: Android model / iPhone model.
- Whether you have a 3D printer.
