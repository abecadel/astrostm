# Open-source astro software survey (reuse & licensing)

> Research date 2026-11-29. Star counts read from GitHub HTML — approximate
> (±5%). `(est.)` = estimate, `n/f` = not found, `verify` = low confidence.
> Commercial products are in [products.md](products.md).

**Corrections to common assumptions:** PHD2 is **BSD-3** (not GPL) · INDI core
is **LGPL-2.1** · Gaia data is **CC BY-NC 3.0 IGO** (non-commercial).

## 1. Mount control / device frameworks

| Name | Purpose | Lang | License | ★ / activity | Reuse for us |
|---|---|---|---|---|---|
| **INDI** | Linux/macOS device protocol (XML/TCP 7624) | C/C++ | LGPL-2.1 | ~459★, v2.2.1 | Interop: speak LX200 so `lx200generic`/OnStep drivers work. Relevant drivers: `indi_skywatcherAltAzMount`, `indi_ieq_telescope` (CEM25P, v2.5; `indi_ioptronv3` is v3-only). Alignment Subsystem = algorithm ref |
| indi-3rdparty | vendor drivers (eqmod…) | C++ | LGPL mostly, some GPL | ~165★ | `indi-eqmod` = clean Sky-Watcher protocol reference |
| **INDIGO** | next-gen INDI-compatible, built-in web panel, agents | C | BSD-style | ~207★ | **High** — permissive C, borrow driver/agent logic |
| **ASCOM Alpaca** | HTTP/JSON REST + UDP 32227 discovery | spec | open spec | standard; Platform 7.1u2 (Feb 2026) | **Implement Telescope V4 + Focuser on ESP32** |
| ConformU | Alpaca conformance tester | C# | GPL-3 | ~21★ | **Use in CI** (running it ≠ obligations) |
| TinyAlpacaServer | Alpaca server for MCUs | C++ | MIT | ~8★ | starting point for ESP32 Alpaca |
| EQMOD | Windows ASCOM for Synta EQ | VB6/C++ | LGPLv2/GPLv3 conflicting | slow | protocol knowledge only |
| GSServer (GSS) | ASCOM for Synta mounts, PEC | C# | GPL-3 | ~68★ | protocol quirks/PEC reference |
| **OnStep / OnStepX** | full DIY mount firmware | C++ | **GPL-3** | ~249★, very active | **Most relevant codebase.** Runs on STM32F4 (F303/F401/F411/F446). Option 1: emulate its command set. Option 2: fork → GPL-3 |
| TeenAstro | OnStep derivative | C++ | GPL-3 | ~33★ | alt-az/EQ math worth reading |
| **OpenAstroTracker FW** | OAT/OAM firmware, LX200-style | C++ | **MIT** | ~124★ | copyable stepper/TMC2209/LX200 parser/tracking |
| AstroEQ | emulates Synta motor protocol | C++ | unnamed (verify) | ~56★, FW 8.25 | reference for SW protocol emulation |
| Stellarium telescope plugin | LX200/NexStar/INDI/ASCOM | C++ | GPL-2 | ~10.2k★ | interop via LX200/NexStar |
| Ekos (KStars) | full imaging suite | C++ | GPL-2+ | 3.8.4 (Aug 2026) | interop + algorithm reference |

Protocol docs (data, not code):
[Sky-Watcher Motor Controller Command Set](https://inter-static.skywatcher.com/downloads/skywatcher_motor_controller_command_set.pdf) ·
[SynScan App Protocol](https://skywatcher.com/download/manual/application-development/) ·
[iOptron RS-232 v2.5 (CEM25P)](https://www.ioptron.com/v/ASCOM/RS-232_Command_Language2014_V2.5.pdf) ·
[pysynscan](https://github.com/nachoplus/pysynscan)

## 2. Capture & sequencing

| Name | Lang | License | ★ / activity | Reuse |
|---|---|---|---|---|
| KStars/Ekos | C++ | GPL | 4 releases 2026, live stack since 3.8 | interop (INDI) |
| **N.I.N.A.** | C# | MPL-2.0 | ~268★, 3.2 (Nov 2025) | interop via Alpaca; study sequencer |
| CCDciel | Pascal | GPL | ~59★ | Alpaca test client |
| SharpCap | — | closed | very popular | its PA UX is the expectation |
| FireCapture / AstroDMx | — | closed freeware | — | — |
| Siril live stack | C | GPL-3 | 1.4.x | algorithm ref / external |
| ALS | Python | GPL-3 | ~78★ | lightweight live stack ref |
| Astroberry Server | shell | n/f | archived Feb 2026 → Astroberry OS | — |
| AstroArch | shell | MIT | ~118★ | reference companion image |
| indi-allsky | Python | GPL-3 | ~491★ | web UI/camera pipeline model |

## 3. Guiding

| Name | Lang | License | Reuse |
|---|---|---|---|
| **PHD2** (2.6.14, ~305★) | C++ | **BSD-3** | **Port** Hysteresis / ResistSwitch / LowPass2 / calibration math. Interop via **JSON-RPC server TCP 4400** (`guide`, `dither`, `get_app_state`, `guide_pulse`; events `GuideStep`, `SettleDone`, `StarLost`) |
| PPEC / GP guider | C++ (Eigen) | BSD-3 | phone/ESP32-S3; heavy for small MCU |
| Ekos internal guider | C++ | GPL | interop only |
| lin_guider / MetaGuide | — | GPL / closed | low |

## 4. Plate solving

| Name | Lang | License | Notes / reuse |
|---|---|---|---|
| astrometry.net (~882★) | C/Py | GPL-3 | Separate process on companion/PC. For our FOVs (1–2° main scope, 3–10° guide) → indexes 4107–4110 + 5203–5206 ≈ 0.3–1 GB (est.) |
| **ASTAP** (v2026.11.29) | Pascal | MPL-2.0 | CLI on companion/phone. DBs: D05, D20 (~100–400 MB est., practical), D50 (~900 MB), D80, G05 (>6°), W08 (>20°) |
| StellarSolver | C++ | GPL-3 | separate process only |
| **tetra3 (ESA)** | Python | **Apache-2.0** | lost-in-space, small DB (tens of MB wide-field) — **excellent for phone/embedded** |
| **cedar-solve** | Python | Apache-2.0 | faster fork, used by PiFinder; Rust `tetra3` crate |
| **cedar-detect** | Rust | **verify** (other agent reports FSL-1.1-MIT — restricts competing commercial use) | top pick for centroiding |
| Siril solver | C | GPL-3 | reference |
| Watney | C# | MIT? (verify) | permissive alternative |

**Catalog licensing:** Gaia DR3 = CC BY-NC → for any sold product, use
Hipparcos/Tycho-2/BSC-derived DBs; ASTAP D-series and astrometry 5200 are
Gaia-derived → user downloads rather than bundled.

## 5. Autofocus

| Name | License | Reuse |
|---|---|---|
| Ekos Focus — **Linear 1 Pass** (V-curve + LM hyperbola/parabola fit, 2σ clip) | GPL | re-implement algorithm from docs (~200 lines) |
| NINA AF + Hocus Focus | MPL-2.0 | mirror pipeline: hot-pixel filter → blur → detection → HFR/FWHM |
| myFocuserPro2 | **unclear** ("all rights reserved" vs MIT) | **don't copy code**; feature/protocol ref |
| **Moonlite protocol** | vendor, undocumented ([PDF](https://indilib.org/media/kunena/attachments/1/CommandSet_Combined.pdf)) | **implement** — drivers everywhere. Verify spellings vs INDI `moonlite.cpp` |
| Bahtinov Grabber | n/f | re-implement spike analysis on phone |
| Metrics | — | HFR/HFD, FWHM, star count; contrast/Laplacian variance for planets |

## 6. Processing & stacking

| Name | License | Reuse |
|---|---|---|
| Siril | GPL-3 | recommend as external processor |
| DeepSkyStacker | **BSD-3** (~1.1k★) | registration/triangle matching, kappa-sigma for phone live stack |
| GraXpert | GPL-3 | external tool |
| StarNet | v1 code MIT, weights CC BY-NC-SA | weights not shippable commercially |
| Astropy | BSD-3 | tooling to build our compact catalogs |
| PixInsight / Sequator | closed | — |

## 7. Planetarium, catalogs, astro math

| Name | Lang | License | Reuse |
|---|---|---|---|
| Stellarium (~10.2k★) | C++ | GPL-2 | interop |
| Stellarium Web Engine | C→WASM | **AGPL-3** | avoid embedding |
| Stellarium Mobile | — | closed | interop (NexStar/SynScan/LX200) |
| Cartes du Ciel | Pascal | GPL-2+ | interop |
| **Astronomy Engine** (~1.1k★) | C/C#/JS/Py/Kotlin | **MIT** | **embed in firmware AND app** — same math both ends, ±1′ |
| **ERFA** | C | **BSD-3** | **embed** for arcsecond apparent place (J2000→JNow→topocentric) |
| libnova | C | LGPL-2+ | avoid static-linking in firmware |
| SuperNOVAS | C | MIT-style (verify) | ERFA alternative |
| **OpenNGC** | CSV | CC-BY-SA-4.0 | ship as separate data file w/ attribution |
| HYG | CSV | CC BY-SA (verify) | named stars |
| **Yale BSC5** | data | free (NASA/CDS) | **on-MCU alignment catalog** (~200 KB) |
| Hipparcos / Tycho-2 | data | ESA/CDS attribution | goto/solver catalogs |

## 8. Mobile / web clients
- INDI Web Manager (LGPL, FastAPI REST) — model for companion REST.
- **INDIGO web control panel** — closest open "phone UI served by device".
- Alpaca `/setup` page — every Alpaca device should serve one.
- AlpacaScope — archived; **SkySafari now speaks Alpaca natively**.
- OnStep Android app / SHC web — UX reference.
- **No mature open-source native phone app for full mount control found — a
  real gap this project could fill.**

## License strategy

1. **Interoperating is free.** Implementing LX200/OnStep, Sky-Watcher motor &
   SynScan, iOptron RS-232, NexStar, Moonlite, Alpaca, INDI XML, PHD2 JSON-RPC
   creates no derivative work. Write from protocol docs; consult GPL code only to
   resolve behaviour questions (don't transcribe).
2. **GPL** (OnStepX, TeenAstro, GSS, KStars, Stellarium, Siril, astrometry.net,
   StellarSolver…): copying code ⇒ whole firmware GPL-3, incl. anti-tivoization
   (users must be able to reflash). Separate processes = aggregation, fine.
3. **AGPL** (Stellarium Web Engine): avoid in the app.
4. **LGPL** (INDI, libnova): fine dynamically linked; awkward static in firmware
   → avoid in firmware. **MPL-2.0** (NINA, ASTAP, Hocus Focus): file-level
   copyleft, workable.
5. **Permissive** — copy with attribution: Astronomy Engine, ERFA, PHD2,
   DeepSkyStacker, OAT firmware, TinyAlpacaServer, INDIGO, tetra3/cedar-solve
   (Apache NOTICE), Astropy. Keep `THIRD_PARTY_NOTICES` + About screen.
6. **Unclear** — don't copy: myFocuserPro2, AstroEQ, Bahtinov Grabber,
   cedar-detect (verify).
7. **Data ≠ code**: OpenNGC/HYG CC-BY-SA as separate files; Gaia NC; StarNet
   weights NC.

**Recommendation:** license firmware **MIT or Apache-2.0** (or GPL-3 if we fork
OnStepX — decide early, see [open questions](../00-overview/open-questions.md)).
Core from Astronomy Engine + ERFA + PHD2 algorithm ports; interop with
everything else via protocols.

## Top 10 to reuse / interoperate with

1. **Alpaca server on ESP32** (Telescope V4 + Focuser, discovery, `/setup`),
   validated by ConformU in CI. Ref: TinyAlpacaServer.
2. **LX200 / OnStep-extended** over USB, TCP 9999/4030, BLE → INDI, ASCOM,
   Stellarium, SkySafari, OnStep Android app.
3. **Sky-Watcher motor/SynScan emulation** + **iOptron v2.5** command set (CEM25P)
   (refs: official PDFs, AstroEQ, indi-eqmod).
4. **Astronomy Engine** in firmware + app.
5. **ERFA** for the tracking loop.
6. **PHD2**: interop (ST-4/pulse + JSON-RPC 4400), port BSD guide algorithms,
   PPEC on phone.
7. **cedar-detect + cedar-solve/tetra3** with our own Hipparcos/Tycho-2 DB.
8. **ASTAP CLI / astrometry.net** as user-downloadable solvers on companion/PC.
9. **Linear 1 Pass autofocus** + **Moonlite** focuser protocol.
10. **Catalogs**: BSC5 (MCU), OpenNGC (DSO), HYG (names), Hipparcos/Tycho-2
    (solver). Testbeds: INDI/Ekos, NINA, Stellarium, SkySafari.

## Still to verify
AstroEQ / cedar-detect / HYG licenses · ASTAP D05/D20 sizes · astrometry 5200
total size · OnStepX STM32 board list · Moonlite spellings · ASCOM license per
repo · Hipparcos/Tycho-2 commercial redistribution terms.
