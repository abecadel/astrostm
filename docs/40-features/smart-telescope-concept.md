# Concept: a DIY "smart telescope" (Seestar-like) from the old Discovery

> Question from the user: *can we make something like a ZWO Seestar out of the
> old Discovery 150 + STM32 + smartphone?*
> **Short answer: yes, but not with STM32 + phone alone. It also needs a camera
> at the telescope's focus and something to process the images: a small Linux
> board, or possibly the phone itself.** The STM32 stays the mount brain.

## What a Seestar actually does
1. **Start** → level check, GPS/time from phone, compass.
2. **Plate-solve auto-calibration** (no user star alignment).
3. **Autofocus** (motor focuser).
4. **GoTo + solve + re-center** until the target is centered.
5. **Live stacking** of short subs (~10 s), with alt-az **field-rotation**
   compensation, dark subtraction, auto stretch.
6. Shows the growing image on the phone; saves FITS/JPEG.
7. Plan mode, mosaics, dew heater, all in one sealed unit.

All of this is **software + a camera**. The Discovery already has the GoTo
alt-az mount and much bigger optics than a Seestar.

## Discovery 150 vs Seestar S50

| | Seestar S50 | Discovery 150 + camera (e.g. IMX462 / IMX585, 2.9 µm) |
|---|---|---|
| Aperture / FL | 50 mm / 250 mm, f/5 | **150 mm / 750 mm, f/5** |
| Light collected | 1× | **9×** |
| FOV | ~1.29° × 0.73° | IMX462: **0.43° × 0.24°**; IMX585: **0.85° × 0.48°** |
| Pixel scale | ~2.4″/px | 0.8″/px (bin 2×2 → 1.6″/px) |
| Mount | alt-az, integrated | alt-az, MC006 DC servos + encoders, gear backlash |
| Setup | zero | collimation, dew, cabling, balance |
| Portability | 3 kg | heavier, open tube |

Field rotation sanity check (lat 52°, Alt 45°, Az 0): ~13°/h. With a 10 s sub
and a ~0.24° half-field, corner smear ≈ 0.5″ → **10–30 s subs are fine**; stack
with per-frame rotation (from plate solve) like Seestar.

Consequences: smaller FOV (galaxies, planetary nebulae, globulars, Moon/planets
great; big nebulae need mosaics), more demanding tracking (0.8″/px → bin, keep
subs short, reject bad frames, solve-and-recenter often).

## Missing pieces & options

### 1. Main camera at prime focus
| Option | Pros | Cons |
|---|---|---|
| **USB astro camera** (IMX462 / IMX585 / IMX533 class: ZWO, Player One, SVBony) | proven, low noise, long exposures | needs Linux host (ZWO/most SDKs closed, Linux/Win/mac) |
| **Pi CSI camera module** (IMX462 / IMX477 HQ / IMX296 STARVIS boards) | cheap (~€30–60), PiFinder proves astro use with libcamera | need a 1.25″ adapter; long-exposure support varies by module `[verify]` |
| UVC USB camera to phone (Android USB host) | no extra computer | few UVC cams allow long exposures; iOS support uncertain `[verify]` |
| Phone at eyepiece (afocal) | free | Moon/planets only; no DSO stacking worth it |
| STM32 + DCMI (OV2640/OV5640) | all-MCU | **not viable** for DSO (noise, IR-cut, short exposures) |
| STM32N6 + MIPI IMX462 | all-embedded, instant on | big custom effort (drivers, ISP tuning, stacking on MCU) |

⚠ **Prime-focus reach unverified:** some 150/750 Newtonians can't reach focus
with a DSLR. Small astro cameras sit deeper in the focuser and usually reach it,
but check before buying. A Barlow or a shorter extension may be needed.

### 2. Image brain (solve + stack)
| Option | Notes |
|---|---|
| **Raspberry Pi 4/5 (or CM)** in the box | **Recommended.** Runs cedar-detect + cedar-solve/ASTAP, live stack (OpenCV/Siril-style), INDI optional. Its WiFi can also serve the phone. ~20–40 s boot. |
| Pi Zero 2 W | cheap, enough for solving + modest stacking at 1080p; tight for IMX585 4K |
| Phone does the stacking | phones are fast; box streams raw frames over WiFi (1080p 16-bit ≈ 4 MB/frame every 10 s — OK). Phone-side solving with tetra3-style DB. More app work, works without Pi if camera is on Android USB `[verify]` |

### 3. Autofocus
Discovery has a manual rack-and-pinion focuser → add a stepper (NEMA 17 /
28BYJ-48) with a bracket + coupler/belt on the coarse knob (3D-printed brackets
are common; or a commercial focus motor kit). TMC2209 driven by the **STM32**;
HFR V-curve computed by the image brain. Watch backlash.

### 4. Finder camera (optional but nice)
Wide-field finder cam (10–15° FOV) for instant lost-in-space solving →
auto-alignment even when the main FOV is tiny. Could even be the **phone camera
in a bracket** (StarSense Explorer style) or a cheap Pi camera with a short lens.

### 5. Leveling, location, time
Phone provides GPS + time. Optional IMU in the box → "tripod is 0.4° low
toward NE" (also falls out of the pointing model terms AN/AW).

### 6. Dew & power
12 V battery, dew strap on secondary/finder via a MOSFET channel on the STM32.

## Proposed system

```
 ┌──────────── Phone app (UI) ─────────────┐
 │ Start · targets · live image · settings │
 └───────────────▲─────────────────────────┘
                 │ WiFi (WebSocket/HTTP), BLE for setup
 ┌───────────────┴──────────────────────────────────────┐
 │  Box                                                  │
 │  Raspberry Pi (image brain)  ◄──UART──►  STM32 (mount │
 │  - camera capture (USB/CSI)               brain)      │
 │  - star detect + plate solve              - SW motor  │
 │  - live stack + derotation                  protocol  │
 │  - autofocus HFR                          - tracking  │
 │  - WiFi AP / LX200 / Alpaca               - pointing  │
 │                                             model     │
 │                                           - focuser   │
 │                                           - dew, IMU  │
 └──────────┬───────────────────────────────┬───────────┘
            │ USB / CSI                      │ RJ-12 single-wire TTL
       main camera                     Discovery MC006
```
(ESP32 becomes optional when a Pi is present; keep it if we want the
instant-on mount control without waiting for Linux to boot.)

## Phased roadmap
1. **M1 — Smart mount**: STM32 drives the Discovery directly; phone app GoTo,
   tracking, 2/3-star alignment + pointing model; LX200/SynScan emulation for
   SkySafari/Stellarium.
2. **M2 — Plate-solve alignment**: camera + Pi; "Start" auto-aligns from 3–6
   solved points; solve-and-center on every GoTo.
3. **M3 — Live view & live stacking**: 5–30 s subs, rotation-aware stacking,
   auto-stretch, darks, save FITS/PNG.
4. **M4 — Autofocus**: motorised focuser + V-curve.
5. **M5 — One-button session**: plan list, mosaics, collimation assistant,
   dew control.

Rough added cost over the mount box: Pi 4/5 (~€80–130) + camera (~€50 CSI module
to ~€250 USB astro cam) + focuser motor kit (~€20–40) + misc (~€30).
**~€180–450**, vs ~€500+ for a Seestar S50 — with 9× the aperture but far more
DIY effort and setup.

## Risks / unknowns
- Prime-focus reach on this OTA with the chosen camera.
- Discovery tracking smoothness at 0.8″/px (DC servo + backlash) → measure.
- Long-exposure support of Pi CSI astro modules.
- Collimation quality strongly affects results → collimation helper matters.
- Effort: stacking/derotation and solving are significant software — mostly
  reusable from open source (see [open-source survey](../30-landscape/open-source-software.md)).
