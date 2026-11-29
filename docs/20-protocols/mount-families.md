# Supporting many telescope types (non-GoTo, AZ, EQ, harmonic)

> Research date 2026-11-29. `[unverified]` = check on hardware/docs. Tier 1
> remains the Star Discovery 150P. Detailed per-mount docs:
> [skywatcher.md](skywatcher.md), [ioptron.md](ioptron.md).

## Key findings
1. **~4 protocol engines cover ~80% of the market:**
   - **Sky-Watcher motor-controller protocol**: all SW GoTo incl. AZ-GTi,
     Virtuoso, **Wave**, EQ kits, Star Discovery.
   - **LX200 + dialects**: **ZWO AM3/AM5/AM7**, all **OnStep** mounts
     (WarpAstron, Juwei, Pegasus NYX, DIY), Meade, Losmandy Gemini, 10Micron,
     Rainbow (LX200 mode).
   - **iOptron** v2.5 / v3.x.
   - **Celestron NexStar HC** protocol (published); AUX bus reverse-engineered.

   Build the SW engine first (Tier 1). The LX200 engine buys the most mounts per
   hour after that.
2. **Browsers can't open raw TCP/UDP**, so the phone can't talk directly to
   AZ-GTi (UDP 11880), ZWO HC (TCP 4030), iOptron HC, Celestron (TCP 2000) or
   PMC-Eight (TCP 54372). **The ESP32 in the box bridges them.** A cheap
   *WiFi-only dongle* (ESP32 alone) could be a second product for WiFi mounts.
3. **Push-to for non-GoTo scopes is cheap:** two quadrature encoders on STM32
   timers + **Tangent/BBox** emulation (SkySafari works too). IMU-only azimuth is
   poor near steel. Camera plate-solve is most accurate.
4. **Key driver flag `needsAppAlignment`:** the SW motor protocol, Celestron AUX,
   Tangent DSC and iOptron Special Mode give *axis counts*, so the **phone owns the
   pointing model**. LX200, iOptron v2.5/v3, NexStar HC, ZWO and the SynScan App
   protocol align in the mount, so the phone sends RA/Dec. Tier 1 is the axis-count
   kind, so build both paths from day one.

## 1. Non-GoTo (push-to)

### Encoder DSC
- Products: Tangent BBox, Nexus DSC, Sky Commander, Argo Navis. All use two
  encoders and 2-star alignment (Taki/Toshimi matrix).
- **Tangent/BBox protocol:**
  - host sends `Q` (no CR) → reply `+01234\t-00123\r` (raw counts);
  - `R` sets/queries resolution; deg = counts × 360 / resolution;
  - SkySafari sends a burst of ~a dozen `Q`s on connect, so tolerate them;
    9600 baud is common.
  - Sources: [SiTech cmds](https://www.astro.louisville.edu/software/xmtel/archive/xmtel-indi-6.0/xmtel-6.0l/planewave/sitech/sitech_commands.txt),
    [Project Pluto](https://projectpluto.com/encoders.htm).
- **Encoders:**
  - CUI AMT102-V: 48–2048 PPR, ×4 → 8192 counts/rev ≈ 2.6′/count direct
    (`[verify datasheet]`);
  - US Digital optical: 4000–10000 CPR;
  - AS5600/AS5048 magnetic: absolute, coarser, steel-sensitive.
- **DIY reference:** [DobsonianDSC (ESP32 → SkySafari)](https://www.github.com/vlaate/DobsonianDSC),
  TeensyDSC, Dave Ek's Bluetooth DSC.
- **Box needs:** 2 quadrature inputs on timers in encoder mode (TIM2/TIM5 32-bit),
  optional index, 5 V tolerance. **Firmware counts + answers Q/R; alignment math
  lives in the phone.**

### IMU push-to
- Altitude from an accelerometer: ~0.1–0.3° once calibrated.
- **Azimuth from a magnetometer is poor:** BNO085/086 is 3.0° static / 4.5° dynamic,
  0.5°/min drift ([SparkFun](https://www.sparkfun.com/products/22857)). Users
  report ±2–7°. Steel tubes and counterweights distort it.
- Gyro dead reckoning drifts degrees per minute.
- Phone `DeviceOrientationEvent` gives the same magnetometer-grade azimuth.
- → **Use it as a "rough finder assist"**; a good hybrid is accelerometer for alt + encoder
  (or frequently re-synced gyro) for az.

### Camera push-to
- StarSense Explorer ~0.25° typical; PiFinder (Pi + Tetra3, ~0.5 s, LX200 to
  SkySafari on 4030); Cedar/Hopper (claims sub-arcminute `[unverified]`);
  [PushNav](https://meridianfield.github.io/pushnav/) (laptop camera).
- In-browser plate solving is the risky part. See
  [phone camera calibration](../40-features/phone-camera-calibration.md).

## 2. Support table

Docs: P = vendor-published, P* = published via third party, RE = reverse-engineered.

| Family | Examples | Protocol | Port / levels / baud | Docs | Bypass HC? | Box needed? | Tier |
|---|---|---|---|---|---|---|---|
| **SW alt-az wired** | **Star Discovery (MC006)**, AZ GoTo, SynScan Dobs, FlexTube GoTo | SW motor cmd set | HC RJ-12 TTL 5/3.3 V, TX+RX tied + Drop, 9600 | P | **Yes** | yes | **1** |
| SW via SynScan HC | any SynScan V3/V4/V5 | SynScan serial v3.3 | HC RS-232 9600 | P | n/a | yes (MAX3232) | 1b fallback |
| SW WiFi alt-az | AZ-GTi, Virtuoso GTi, SA-GTi, AZ-GTiX | motor protocol over WiFi | **UDP 11880**, 192.168.4.1; also HC port | P | yes | bridge or wired | 1b |
| SW EQ | EQ3/EQ5 kits, HEQ5, EQ6-R, EQM-35, AZ-EQ5/6, EQ8 | motor protocol (EQMOD/EQDIR) | HC port TTL separate TX/RX 9600; built-in USB on some (115200? `[unverified]`) | P | **yes** | yes | **2** |
| **SW Wave** (strain-wave) | Wave 100i/150i | motor protocol `[likely, verify]` | USB-B, WiFi+BT, HC optional | P | yes | bridge | **2** |
| **iOptron legacy** | **CEM25P**, iEQ30/45, SmartEQ, ZEQ25 | RS-232 Command Language **v2.5** | 8408 HC serial RS-232 9600 | P | **no** (in HC) | yes | **1 (#2)** |
| iOptron current GEM | CEM26, GEM28, CEM40, GEM45, CEM70, CEM120 | **v3.10** | USB/serial (115200 `[verify per model]`), Ethernet some, WiFi via HC (TCP 8899 `[verify]`) | P | partly | yes | 2 |
| **iOptron strain-wave** | HEM15/27/44, HAE16C/29/43 | v3.x; HAE AA "Special Mode" (`:ZZZ#`, 115200) | USB on 8409 HC, WiFi in HC | P | no | yes | 2–3 |
| **ZWO AM** (strain-wave) | AM3, AM5, AM5N, AM7 | LX200-derived + ZWO ext. (`:GVP#`, `:GU#`, park/meridian) | USB-CDC **9600**; HC WiFi/BT **TCP 192.168.4.1:4030** | P* ([v2.1 in INDIGO repo](https://github.com/indigo-astronomy/indigo/tree/master/indigo_drivers/mount_asi/docs)) | yes | USB-host or TCP bridge | **2** |
| **OnStep-based** | WarpAstron WD-17/20, Juwei-14/17, Pegasus NYX-88/101, DIY OnStepX | LX200 + OnStep ext. | USB-serial (NYX 115200), WiFi TCP 9999/9998 `[verify]`, BT | P (GPL source) | yes | yes | **2** |
| Meade (defunct 2024–25) | LX200 classic/GPS/ACF, Autostar 497 (ETX/LX90), LX85 | LX200 / Autostar | HC RS-232 9600 | P | no | yes | 3 |
| **Celestron via HC** | NexStar SE/SLT/Evolution/CPC, AVX, CGEM, CGX | NexStar HC (`Ka`, `e`, `r`, `P` passthrough) | NexStar+ mini-USB or RJ-22 RS-232, 9600 | P | n/a | yes | **2** |
| Celestron AUX direct | same + StarSense, Evolution WiFi | AUX packets (0x3B…) | RJ-12 TTL 19200 half-duplex RTS/CTS; WiFi TCP 2000 @ 1.2.3.4 | **RE** | yes (then alignment/home are ours) | yes | 3 |
| Explore Sci PMC-Eight | iEXOS-100, EXOS-2, G11 PMC-8 | ESGx ASCII | RS-232 or WiFi TCP 54372 `[verify]` | P | no HC | yes | 3 |
| Losmandy Gemini 2 | G11/GM8/Titan | Gemini + LX200 subset | RS-232 9600, USB, Ethernet UDP 11110 | P | is the controller | yes | 3 |
| 10Micron | GM1000–GM4000 | extended LX200 | RS-232, Ethernet TCP 3490/3492 | P (owners) | n/a | yes | 4 |
| Rainbow Astro | RST-135/135E, RST-300 | LX200 mode + native | USB + WiFi | P* | yes | yes | 3 |
| Benro Polaris | astro head | proprietary WiFi | WiFi | ? | — | yes | 4 |
| Avalon / Sharpstar strain-wave | StarGO-controlled | LX200-like `[unverified]` | USB/WiFi | ? | ? | yes | 4 |
| **Non-GoTo + encoders** | any manual Dob/EQ/AZ | Tangent/BBox out | 2 quadrature → STM32 | P (de facto) | n/a | yes | **2** |
| **Non-GoTo, phone only** | any manual scope | app math only | phone IMU/camera | n/a | n/a | **no** | 2 (cheap win) |
| Motorise-a-manual kits | SW EQ upgrade kits, AstroEQ, OnStep kits | SW motor / LX200 | — | P | — | — | covered by Tiers 1–2 |

### Family notes
- **Sky-Watcher** publishes three layers
  ([downloads](https://skywatcher.com/download/manual/application-development/)):
  motor-controller set (box speaks this), SynScan HC serial v3.3, and **SynScan
  App Protocol (2025-09-30)**, an ASCOM-ITelescopeV3-shaped text protocol on
  UDP/TCP 11881 (useful if the user keeps the SynScan app in the loop; raw
  sockets, so box-side only).
- **iOptron:** v2.5 (CEM25P) and v3.10 differ enough to be separate dialects.
- **ZWO:** serial 9600; WiFi via HC at 192.168.4.1:4030; partial LX200; pulse
  guide reported broken over serial on AM5N fw 1.8.8 ([forum](https://bbs.zwoastro.com/d/26117/1)).
  Cross-check: [Rust crate zwo_mount_control](https://docs.rs/crate/zwo_mount_control/latest/source/README.md).
- **Celestron:** prefer the published HC protocol; AUX direct means owning
  alignment; Celestron discourages third-party use of the CGX USB port.

### Harmonic / strain-wave specifics
- **Large, fast periodic error** (±10–30″ p-p `[general knowledge]`) →
  autoguiding effectively mandatory; expose `canPulseGuide` + guide rate.
  Encoder versions (HAE-EC, iOptron -EC, RST-135E) close the loop internally.
  Software PEC is of little value on them.
- **~Zero backlash**: no compensation, but spring-back under wind/imbalance.
- **No counterweight** → the tripod can tip: payload warning, "reduce slew
  speed", brakes (HAE, NYX, AM5 have power-off brakes; park before firmware
  updates).
- **Alt-az ↔ EQ switching** (ZWO, HAE AA mode, OnStep, NYX) → runtime
  `mountGeometry`, re-read after connect; meridian flip only in EQ.
- Home/zero sensors → rely on the mount's park/home.

## 3. Unified architecture

**Prior art:**
- **ASCOM `ITelescope`** has capability booleans (`CanSlewAsync`, `CanSync`,
  `CanPark`, `CanPulseGuide`, `CanMoveAxis`, `AlignmentMode` …). The SynScan App
  Protocol is literally ITelescopeV3 as text, so it's a good model for our API.
- **INDI `INDI::Telescope`** has capability flags + `GuiderInterface`; protocol
  subclass trees (`lx200generic` → OnStep, 10micron, Gemini, ZWO); **transport
  as a pluggable Connection**. We copy that split.
- **OnStepX:** one firmware, many boards (incl. STM32 F1/F303/F4), LX200 + ext.
  astrostm could itself *serve* LX200/OnStep for DIY builds.

```
Phone app (JS/WASM)                      Box (STM32 + ESP32)
─────────────────────                    ───────────────────────────────
Astronomy core: alignment models,        Link server (BLE GATT / WebSocket / USB)
 Taki matrix, pointing model, catalogs     │ framed RPC {op,args} ↔ {ok,data}
MountDriver API ──────RPC────────────────► MountDriver impls (C), per family:
 capabilities{}                              SW-Motor, SynScanHC, iOptronV25,
 goto/sync/abort/park/unpark                 iOptronV3, LX200 (Meade, ZWO, OnStep,
 track(on,rate) / moveAxis(axis,rate)         Gemini, 10µ, Rainbow), NexStarHC,
 pulseGuide(dir,ms) / guideRate               CelestronAUX, PMC8, TangentDSC
 readEncoders() / readPosition()           Transports: UART single-wire (+Drop),
 pierSide / geometry (EQ|AZ|EQ↔AZ)           UART duplex, RS-232 (MAX3232),
 pec, home, limits                           USB-host CDC, TCP/UDP via ESP32
                                           Encoder timers, IMU (I2C), ST-4 out (optos)
                                           Server personalities: LX200 :4030,
                                             Tangent Q over WiFi/BLE
```

**Rules:**
- **Per-family capability profile** (static JSON: `goto, sync, park, track.rates,
  pulseGuide, st4, encoderRead, pec, geometry[], switchableGeometry,
  needsAppAlignment, hasHomeSensor`) + runtime discovery (`:GVP#`,
  `:MountInfo#`, `:e1`, NexStar `V`).
- **Protocol lives in the box, not the phone.** Timing-sensitive buses (SW
  single-wire + Drop, AUX RTS/CTS + echo, guide pulses) need firmware, and iOS
  has no Web Serial/BLE anyway. The phone sees one MountDriver-level RPC.
- **Pointing model lives in the phone** for axis-count families.
- **Box exposes LX200 :4030 + Tangent** so SkySafari/Stellarium can use it as a
  universal adapter.

### Wired vs the mount's own WiFi
| Mount | Own radio | Phone browser direct? | Box role |
|---|---|---|---|
| AZ-GTi / Virtuoso / Wave / SA-GTi | UDP 11880 (Wave + BT) | ✗ raw UDP | ESP32 joins mount AP, bridges; or wire HC port |
| ZWO AM3/5/7 | HC WiFi TCP 4030, BT | ✗ | TCP bridge or USB-host CDC (STM32 OTG) |
| iOptron WiFi HC | TCP | ✗ | bridge / RS-232 / USB |
| Celestron Evolution / SkyPortal | TCP 2000 | ✗ | bridge |
| PMC-Eight | TCP/UDP | ✗ | bridge |
| OnStep / WarpAstron / Juwei / NYX | WiFi web UI + LX200 TCP | web UI only | bridge |
| Star Discovery, CEM25P, Meade, legacy Celestron | none | n/a | **wired, box mandatory** |

Phone↔box transport analysis: [static-phone-architecture](../50-architecture/static-phone-architecture.md).

## 4. Tiers, effort, risk
| Tier | Target | Effort | Risk |
|---|---|---|---|
| **1** | Star Discovery 150P (SW motor, single-wire + Drop) | M: bus timing, axis-count → alt-az, **phone-side alignment** | Med |
| **1** | iOptron CEM25P (v2.5 RS-232 via 8408) | S–M | Low |
| **2a** | All Sky-Watcher (EQDIR wired + UDP 11880 bridge): AZ-GTi, Virtuoso, SA-GTi, EQ kits, HEQ5, EQ6-R, EQM-35, AZ-EQ, **Wave** | S per variant, M for EQ geometry | Low–Med (board quirks via `:e1`) |
| **2b** | LX200 engine + dialects: **ZWO AM**, **OnStep** (WarpAstron, Juwei, NYX, DIY), Meade | M engine, S per dialect | Med (dialect differences, ZWO guiding) |
| **2c** | Push-to: encoder DSC + Tangent server; phone-IMU mode | S fw, M app (shares Tier-1 alignment) | Low (encoders) / High (IMU) |
| **2d** | iOptron v3.10 (CEM26/40/70/120, GEM28/45, HEM, HAE) | S–M | Low–Med |
| **2e** | Celestron NexStar HC protocol | S | Low |
| **3** | Celestron AUX, Gemini 2, PMC-Eight, Rainbow LX200, iOptron Special Mode, camera push-to | M–L | Med–High |
| **4** | 10Micron, Benro Polaris, Avalon/Sharpstar, Rainbow native | L / unknown | High |

The SW engine + phone-side alignment model are unavoidable for Tier 1 and get
reused for AZ-GTi/Wave, Celestron AUX, DSC push-to and iOptron Special Mode.

## 5. Legal notes (not legal advice)
- Published protocols are intended for third-party control; implement from the docs.
  **Don't redistribute vendor PDFs in the repo**; link them.
- Celestron AUX is RE: interoperability RE is generally allowed (EU 2009/24/EC
  Art. 6, US DMCA §1201(f)); risk of breaking on firmware updates.
- GPL code (OnStep, EQMOD; INDI drivers mixed) is reference only unless astrostm is
  GPL-compatible.
- Trademarks: nominative use only ("works with Sky-Watcher SynScan mounts").
- Electrical: RS-232 ±12 V → MAX3232; SW TTL 5/3.3 V; Celestron AUX level
  `[verify]`; optos for ST-4; firmware slew limits + abort (strain-wave tripods
  can tip, and a slew can hit the pier).

## 6. Verify on hardware / docs
1. Wave 100i/150i protocol + USB baud.
2. EQ6-R / AZ-EQ built-in USB baud.
3. iOptron HEM/HAE/CEM40/70 baud, USB location, WiFi port.
4. ZWO pulse-guide on current firmware; WiFi in mount vs HC.
5. Rainbow LX200 coverage; NYX-101 OnStep coverage.
6. Celestron AUX TTL voltage; CGX USB baud.

Protocol PDFs: [SW motor](https://inter-static.skywatcher.com/downloads/skywatcher_motor_controller_command_set.pdf) ·
[SynScan v3.3](https://inter-static.skywatcher.com/downloads/synscanserialcommunicationprotocol_version33.pdf) ·
[iOptron v2.5](https://www.ioptron.com/v/ASCOM/RS-232_Command_Language2014_V2.5.pdf) ·
[iOptron v3.10](https://www.ioptron.com/v/ASCOM/RS-232_Command_Language2014V310.pdf) ·
[iOptron Special](https://www.ioptron.com/v/ASCOM/iOptronSpecialRS232Language.pdf) ·
[ZWO v2.1](https://github.com/indigo-astronomy/indigo/tree/master/indigo_drivers/mount_asi/docs) ·
[Meade Autostar](https://www.weasner.com/etx/autostar/2010/AutostarSerialProtocol2007oct.pdf) ·
[NexStar](https://www.as.up.krakow.pl/rzeczy/1154108406_nexstarcommprot.pdf) ·
[AUX (Paquette)](https://www.astro.louisville.edu/software/xmtel/archive/xmtel-indi-6.0/xmtel-6.0l/support/nexstar/NexStar_AUX_commands_10.pdf)
