# Similar products & DIY controllers

> Survey of commercial boxes, apps, smart scopes and open DIY firmware — what
> they do and what's worth copying. Research date 2026-11. `[unverified]` marks
> claims not checked against a primary source. Open-source software licenses
> and reuse are in [open-source-software.md](open-source-software.md).

## Commercial "astro computers"

### ZWO ASIAIR (Plus / Mini / Pro)
- Hardware: original/Pro on Raspberry Pi 3/4; ASIAIR Plus exists in a Rockchip
  ("ASIAIRPLUS" IC label) and a Pi CM4 ("RPICM4") revision. 12 V outputs, USB,
  eMMC, dual-band WiFi. App V3.1 (2026-11).
  https://www.zwoastro.com/product/asiair/
- **Polar align**: "Original" (≈60° RA slew, solve at each position) and
  "All-Sky" (no pole view); live error readout.
- **Plate solve + GoTo**: every GoTo → solve → sync → re-goto until within
  tolerance; *Annotate* overlay; *GoTo image* reproduces a framing.
- **Autofocus**: EAF, HFD V-curve, triggers on temp/filter/time.
- **Guiding**: built-in PHD2-derived guider with dithering.
- **Meridian flip "choreography"**: stop tracking, GoTo after transit, solve to
  confirm pier side, re-center, flip guide calibration, resume; retry every
  minute until confirmed. https://bbs.zwoastro.com/d/14359/1
- **Plan/Autorun** sequences, **live stack**.
- Exposes LX200/SynScan proxy on TCP 4030 (and 9624 in EQMOD mode) for SkySafari.
- App↔box protocol is proprietary; likely JSON-RPC like Seestar (TCP 4700,
  reverse-engineered in seestar_alp) `[unverified for ASIAIR]`.
- Lesson: narrowband filters starve the solver → let user pick solve
  filter/exposure.

### StellarMate (INDI/KStars on Pi / x86)
- Native app drives server-side Ekos: capture, guide, focus, align, PAA; also
  INDI Web Manager and VNC. Recent: AI assistant, Focus Advisor.
- Lesson: app is a thin remote over a server-side automation engine.

### Astroberry
- Rebranded **Astroberry OS**, relaunched 2026-02-10 on Raspberry Pi OS (Trixie),
  Pi 5 / 64-bit. https://astroberry.io/tag/news/

### PrimaLuceLab EAGLE
- Ruggedized Win 11 PC on the scope (NINA/SGP/Voyager), 12 V + variable dew
  outputs, per-port power metering, GPS, inclinometer, SQM.
- Lesson: per-port power/telemetry shown in app.

## Smart telescopes (UX benchmark)
- **ZWO Seestar S30/S50** — level check, compass/GPS, plate-solve
  auto-calibration, autofocus; *no user star alignment*. EQ mode since app 2.40
  (Apr 2025) with plate-solve polar alignment on a wedge.
- **DWARF 3** — similar; EQ wizard needs no Polaris view.
- **Vaonis Vespera/Stellina** — automatic init, live stack, mosaic planning.
- Lesson: user presses **Start**; errors phrased as actions.

## Manufacturer apps / aids

### Sky-Watcher SynScan / SynScan Pro app
https://www.skywatcher.com/download/software/synscan-app/about/
- Connects via WiFi (built-in or dongle), USB/serial (auto baud), BLE.
- Alignment: Brightest Star, 1/2/3-star, **North Level** (AZ), EQ polar align,
  AutoAlign via phone camera, **SynMatrix AutoAlign** (v2.5.2, not iOS —
  undocumented), *Sync samples* (every sync joins the model), *Recover
  Alignment*, **PAE** (local corrections, saveable).
- App acts as a server (SynScan App Protocol) and emulates hand controller on
  TCP 11882 for Stellarium Mobile.
- **SynScan WiFi adapter** = transparent UART↔UDP bridge, port **11880**, AP
  192.168.4.1, 9600 baud default.
  https://cdn.shopify.com/s/files/1/0080/7095/5123/files/synscanwifi_102.pdf
- **Relevance:** our device can emulate this dongle for the (non-WiFi)
  Discovery → SynScan Pro, ASIAIR, SkySafari compatibility for free.

### Celestron StarSense AutoAlign / Explorer
- AutoAlign: camera on OTA solves several fields → automatic multi-point model.
- Explorer: phone in a dock + mirror; on-phone plate solve; arrows to target
  (push-to). https://www.celestron.com/pages/starsense-explorer-technology
- Lesson: phone as the plate-solve camera.

### iOptron Commander / iPolar
- Commander: Windows hub + ASCOM driver; StarFi adds WiFi.
- iPolar: USB electronic polar scope, solves pole region without RA rotation,
  ~30″ spec. Whether CEM25P supports internal iPolar or only AccuAlign optical
  scope: **verify**.
- Hand-controller methods: Polar Iterate Align, Quick Polar Alignment
  `[from memory]`.

### PiFinder (open hardware)
- Pi + IMX296/462 camera + OLED + keypad on OTA; ~100 ms star extraction +
  ~44 ms tetra3/Cedar solve on Pi 4; IMU dead-reckoning between solves.
- Serves **LX200 on TCP 4030** to SkySafari, host `pifinder.local`. Push-to.
  https://pifinder.readthedocs.io/en/main/skysafari.html

## Desktop software (feature reference)
- **KStars/Ekos** — PAA (3 images from any sky, live refresh), Align
  (Capture & Solve → Sync / Slew to Target / Nothing; Load & Slew), Focus
  (Linear 1 Pass hyperbola/parabola fit, backlash/overscan), Scheduler, Guide
  (internal GPG/PPEC or PHD2), INDI Alignment Subsystem (Built-in mesh, SVD,
  Nearest). https://kstars-docs.kde.org/en/user_manual/
- **NINA** — Advanced Sequencer (containers/conditions/triggers), Three-Point
  Polar Alignment plugin, Hocus Focus (hyperbolic AF, tilt/backfocus).
- **SharpCap** — 2-solve polar align near the pole.
- **PHD2** — calibration, Hysteresis/Lowpass2/Resist Switch/PPEC, Guiding
  Assistant (measures PA error, backlash, recommends settings), drift align,
  JSON-RPC server TCP 4400. https://openphdguiding.org/man/Guide_algorithms.htm

## Open DIY firmware (closest relatives)

| Project | HW | Protocol | Notes |
|---|---|---|---|
| **OnStep / OnStepX** | ESP32, Teensy, **STM32** (Blue Pill minimal, F411/F446 boards) | LX200 + big extensions | Alt-az/GEM/fork, TPoint-style model (≤ ~9 stars), PEC, backlash, refraction tracking, Smart Web Server (ports 9996–9999), BT. **Closest reference design.** https://github.com/hjd1964/OnStepX |
| TeenAstro | Teensy + ESP8266 SHC | LX200-like, WiFi 9999 | INDI driver |
| OpenAstroTracker/Mount | Mega / ESP32 + TMC2209 | LX200 subset + `:X` | https://wiki.openastrotech.com |
| **AstroEQ** | ATmega | **Sky-Watcher motor protocol** | Replaces SW motor boards; EQMOD/SynScan/INDI work unchanged |
| ESP SynScan WiFi clones | ESP8266/ESP32 | UDP 11880 bridge | SyntaWiFi, SynScanESPServer, skyconnect, SyntrekWifi |

Note: OnStep/AstroEQ *replace* the mount electronics and drive steppers. Our
device instead sits **in front of the mount's own electronics** — a smart
bridge + brain — though OnStep's protocol, model and UI are directly
reusable inspiration.

## Feature comparison

✓ yes · ~ partial/add-on · ✗ no · ? unverified

| Product | Phone UI | Star align / model | Plate-solve sync | Polar align | AF | Guiding | Flip | Sequencer | Live stack | Open protocol |
|---|---|---|---|---|---|---|---|---|---|---|
| ASIAIR | native | solve-sync | ✓ | 3-pt / All-Sky | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ (LX200 proxy) |
| StellarMate/Ekos | native+VNC | INDI Alignment | ✓ | PAA | ✓ | ✓ | ✓ | ✓ | ~ | ✓ INDI |
| NINA | ✗ | via driver | ✓ | TPPA | ✓ | PHD2 | ✓ | ✓ | ~ | ✓ ASCOM |
| PHD2 | ✗ | ✗ | ✗ | drift/static | ✗ | ✓ PPEC | calib flip | ✗ | ✗ | ✓ JSON 4400 |
| Seestar/DWARF | native | auto | ✓ | EQ wizard | ✓ | n/a | ✗ | ✓ | ✓ | ✗ |
| SynScan Pro | native | 1/2/3-star, PAE, SynMatrix | ✓ phone cam | EQ routine | ✗ | ST-4 | ✗ | ✗ | ✗ | ✓ UDP 11880 |
| StarSense | native | auto | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| PiFinder | web | n/a | ✓ ~150 ms | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ LX200 |
| OnStepX | web (SWS) | TPoint-style | via clients | refine | focuser | ST-4/pulse | ✓ | ✗ | ✗ | ✓ LX200+ |

## Ideas worth stealing

1. **One-button "Start session"** — level/compass check → auto plate-solve 3+
   points → fit model → "Ready, pointing RMS 4′". Alignment hidden unless
   Expert mode.
2. **Speak existing protocols instead of writing drivers** — LX200 (+OnStep
   ext.) on TCP 4030, ASCOM Alpaca + UDP 32227 discovery, SynScan UDP 11880
   emulation, mDNS `astrostm.local`.
3. **Firmware-side physical pointing model** with human-readable terms
   ("tripod 0.4° off level toward NE").
4. **Three-point polar alignment from anywhere** with live arrows; restore
   tracking on exit.
5. **Solve-sync-recenter on every GoTo** with tolerance/retries; separate solve
   exposure/filter.
6. **Phone as plate-solve camera** (StarSense Explorer style) — calibrate
   phone↔OTA offset once.
7. **PHD2-grade guiding** — step calculator, calibration reuse across Dec/flip,
   Guiding Assistant that suggests settings, PPEC; or just expose pulse-guide
   API for PHD2/Ekos.
8. **Meridian-flip choreography** (ASIAIR).
9. **Autofocus done right** — hyperbola fit, one-direction approach, triggers.
10. **Backlash wizard** + final-approach direction.
11. **Newtonian collimation assistant** — defocused-star donut analysis on the
    phone. Open niche.
12. **Polaris clock** + **North Level quick start** for no-camera users.
13. **Simplified NINA-style sequencer** (ASIAIR Plan-like).
14. **Device-hosted web UI first, native wrapper later.**
15. **Load & Slew** — frame a target from any photo.
16. **Power/status telemetry** — voltage, current, dew heaters, inclinometer,
    GPS.

## Open uncertainties
- ASIAIR Mini SoC; ASIAIR app protocol.
- What SynMatrix AutoAlign actually does.
- ~~CEM25P command-set version~~ → resolved: v2.5, no serial PEC (see
  [ioptron.md](../20-protocols/ioptron.md)). iPolar support still open.
- Current OnStepX STM32 board support (check OnStep groups.io wiki).
