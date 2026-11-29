# Calibrating the Discovery with the phone camera

> Research date 2026-11-29. Answers the user's question *"can we use the phone to
> calibrate the Discovery with the camera?"*: **yes.** `[unverified]` = estimate
> or weak source.

## Short answer
- The best use is a **phone plate-solving finder** (StarSense Explorer style).
  It does three jobs:
  1. **auto-align** from 3–6 solved points;
  2. **solve-and-recenter after every GoTo**;
  3. **measure backlash and tracking error**.
- Expected pointing accuracy is **~0.1–0.3°**, which fits easily in the 25 mm
  eyepiece field (1.7°) and comfortably in the 10 mm field (0.7°).
- **The risk is the camera API, not the solver:**
  - **iPhone Safari:** no exposure or focus control.
  - **Chrome Android:** manual `exposureTime` / `iso` / `focusDistance`, but the
    practical maximum exposure is unknown.
  - **Native:** ~1 s on iPhone; 1–30 s plus RAW on many Android phones.
- **Plan:**
  - solver and pointing model in WASM in the PWA now;
  - one evening of camera tests;
  - a thin **Capacitor + custom camera plugin** as the fallback (Android) and
    the near-certain requirement (iOS).

## 1. Phone as a plate-solving finder

### Prior art
- **Celestron StarSense Explorer.**
  - The phone sits in a dock above a tilted mirror with a shade. The rear
    camera sees the sky and solves on every move, so the user never does a
    star alignment.
  - X-Y knobs plus an on-screen bullseye align the camera to the scope.
  - Claimed accuracy ~0.25°.
  - Fails under high cloud and near a bright Moon. Reviews are mixed on light
    pollution. Patented, and locked to bundled scopes.
  - Sources: [tech page](https://www.celestron.com/pages/starsense-explorer-technology),
    [Astronomy review](https://www.astronomy.com/observing/celestrons-starsense-explorer/).
  - Lesson: a **periscope mirror** lets the phone lie flat with a readable
    screen.
- **SynScan "SynMatrix AutoAlign".**
  - Added in v2.5.2 (Aug 2024), **Android only**. Uses **astrometry.net index
    files** natively.
  - v2.6.5 (Oct 2025) added manual focus, a front-camera option and a reticle
    that follows rotation and zoom.
  - The app drives the mount through alignment automatically.
  - This validates the concept, and it validates the iOS camera caveat.
  - [release notes](https://www.skywatcher.com/download/software/synscan-app/about/)

### Geometry and sensitivity

| Camera | 35 mm equivalent | FOV |
|---|---|---|
| Main 1× | 24–26 mm | ~65–70° × 50–53° |
| Main 2× crop | ~50 mm | ~38° × 28° |
| Tele 3× / 5× | 77 / 120 mm | ~26°×19° / ~17°×12° |

- Plate scale: ~60″/px at 4032 px, ~2.1′/px at 1080p.
- **The solve isn't the limit.** Bracket flex, lens distortion and model
  residuals are.
- Limiting magnitude `[unverified estimate]`:
  - native 1 s at ISO 1600–3200, Bortle 5: **mag ~4.5–5.5**;
  - 2–4 s: mag ~5–6;
  - browser video frame (1/15–1/30 s, ISP-denoised): **mag ~2–3, marginal**.

| Limiting mag | Stars in a ~65°×50° field |
|---|---|
| 3 | ~15 |
| 4 | ~40 |
| 5 | ~130 |
| 6 | ~400 |

Tetra3-type solvers need about 4–10 good stars. Phone preview runs at
≥ 15 fps (≤ 66 ms frames), and temporal noise reduction wipes out faint stars
([Google Night Sight](https://research.google/blog/astrophotography-with-night-sight-on-pixel-phones/)).

### Mounting
- **3D-printed finder-shoe cradle** on the Synta finder base (standard shoe
  on the Discovery `[verify unit]`):
  - rigid at all altitudes;
  - light shield;
  - repeatable seating with a stop;
  - optional **45° mirror periscope** so the screen faces the user.
- **NexYZ-type clamp** (~$67) for afocal work through the eyepiece: collimation,
  donuts, backlash/PE measurement, Moon and planets.

### Boresight (phone → tube offset)
1. Centre a star, or a distant object in daytime, in the 10 mm eyepiece.
2. Solve with the phone.
3. Store the **boresight pixel (x0, y0)**. A pixel is independent of field
   rotation.
4. Redo it whenever the phone is reseated. Optionally refine it as an extra
   unknown in the model fit.

### Auto-alignment and pointing model
For N = 3–6 points (alt 30–70°, spread in azimuth, away from the zenith and Moon):
1. The STM32 slews and reports encoder alt/az.
2. The phone captures and solves (RA/Dec, roll).
3. Convert to apparent alt/az (time, site, refraction, boresight).
4. Fit a least-squares **alt-az model**:
   - IA, IE (index);
   - **AN, AW (azimuth-axis tilt = "not level")**;
   - CA (collimation);
   - NPAE (axis non-perpendicularity);
   - optional TF (flexure) and encoder scale.

Three points give 6 equations for 4–6 terms. Six points add redundancy and
outlier rejection. After that, every GoTo ends with **solve-and-sync**. See
also [calibration-and-alignment.md](calibration-and-alignment.md).

## 2. Camera access: web vs native

| Capability | Chrome Android (web) | Safari iOS 26 (web) | Native Android (Camera2) | Native iOS (AVFoundation) |
|---|---|---|---|---|
| Manual exposure | ✓ `exposureTime` (100 µs units); practical max likely ≤ ~0.5–1 s `[unverified]` | **✗** | ✓; advertised often < 1 s, many phones honour 1–30 s | ✓ up to `maxExposureDuration` (~1 s) |
| ISO / gain | ✓ | ✗ | ✓ | ✓ |
| Focus to infinity | ✓ `focusMode:'manual'` + `focusDistance` | **✗** (autofocus hunts) | ✓ | ✓ |
| White-balance lock | ✓ | partial | ✓ | ✓ |
| Lens / zoom | ✓ | `zoom` (17+) | full | full |
| RAW | ✗ | ✗ | DNG (device-dependent) | Bayer RAW / ProRAW |
| Frames for stacking | ISP video frames | ISP video frames | unprocessed YUV/RAW bursts | bracketed bursts |
| **Plate solving** | **probably OK for bright stars, test** | **marginal** | ✓ | ✓ |

- Sources:
  - [W3C impl status](https://github.com/w3c/mediacapture-image/blob/main/implementation-status.md)
  - [webrtcHacks](https://webrtchacks.com/?p=3807)
  - [Dynamsoft (iOS has no focus, Jul 2026)](https://www.dynamsoft.com/codepool/camera-focus-control-on-web.html)
  - [AVFoundation exposure](https://developer.apple.com/documentation/avfoundation/capture-device-exposure)
  - [Camera2](https://developer.android.com/reference/android/hardware/camera2/CameraCharacteristics)
- Vendor astro modes (Pixel Night Sight, Samsung Expert RAW Astrophoto) are
  closed, so they can't be used as an API.
- Existing Capacitor plugins (`@capgo/camera-preview` etc.) lack shutter, ISO
  and RAW control. We need a **custom ~300–600-line plugin** (Camera2 +
  AVFoundation) that returns grey 8/16-bit frames to JS `[estimate]`.
- **Design rule:** use a pluggable **`FrameSource`** (getUserMedia → Capacitor
  plugin → later USB camera). Everything else stays shared.

## 3. Plate solving on the phone (static, no server)

| Solver | Language / licence | Browser readiness | Fit |
|---|---|---|---|
| tetra3 (ESA) | Python, Apache-2.0 | port needed | star-tracker design, 10–30° default DB, ~10 ms solve |
| cedar-solve | Python, Apache-2.0 | port needed | improved tetra3 (PiFinder) |
| **tetra3rs** (`tetra3` crate) | **Rust, MIT** | pure Rust → wasm32 likely `[unverified]` | multiscale DBs, **tracking mode with attitude hint**, distortion calibration, WCS output. **Best WASM candidate.** [GitHub](https://github.com/ssmichael1/tetra3rs) |
| Zodiacal | Rust, Apache-2.0? | **builds for wasm32**, runs in-browser | narrow/deep fields; used by [astro-wasm-solver](https://github.com/jaclerigo/astro-wasm-solver) (real images unvalidated) |
| citra-solve | Rust, MIT | WASM not stated | 10–30°+ with SIP distortion |
| astrometry.net | C (BSD/GPL mix) | no full WASM port | heavy for a PWA; SynScan uses it natively |
| SkySolver.app | proprietary | solves on their server | ✗ offline |
| cedar-detect | Rust, **FSL-1.1-MIT** | likely portable | <10 ms/MP extraction; free hobby use OK, check if ever sold |
| OpenCV.js / own WebGL | Apache-2.0 | ready | simple extractor (8 MB OpenCV.js unnecessary) |

- **Database:** a 20–70° field needs stars to mag ~5.5–6.5 (~2,500–8,000 stars).
  The pattern table is ~0.5–5 MB `[estimate]`. Generate it offline and ship it as
  a static asset.
- **Speed:** PiFinder on a Pi 4 does ~100 ms extraction + 44 ms solve. A phone
  in WASM SIMD should do 30–150 ms + 10–100 ms, **well under 1 s** `[estimate]`,
  so exposure time dominates.
- **Single-threaded is enough.** No COOP/COEP is needed.
- After the first lost-in-space solve, switch to **tracking mode** using the
  encoder prior. Matching only the brightest 10–20 stars is fast and robust in
  haze.
- Fit a radial distortion term once per phone.

## 4. Other phone-camera calibration ideas

| Idea | How | Feasibility | Accuracy | Effort | Prior art |
|---|---|---|---|---|---|
| **Plate-solve auto-align** | §1 | Android web likely; iOS native | 0.1–0.3° → 0.05–0.15° after recenter | M–H | StarSense, SynScan |
| **Boresight offset** | centre in 10 mm, solve, store pixel | web OK (daytime target) | ~0.05° | L | StarSense / SynScan reticle |
| Red-dot alignment | GoTo a bright star, user adjusts the dot | trivial | — | L | — |
| **Level** | phone accelerometer, flip-180° calibration | web (iOS needs a permission prompt) | ~0.1–0.5° | L | level apps |
| **Rough north** | magnetometer + declination, held **away from the tube** | web | ±3–10° (seed only; the solver removes it) | L | SynScan North Level |
| **Declination, Poland** (WMM-2025, 29 Nov 2026) | embed the WMM coefficient file | — | Warsaw **+7.05°E**, Gdańsk +6.89°, Kraków +6.39°, Poznań +6.10°, Wrocław +5.92° ([NOAA](https://www.ngdc.noaa.gov/geomag/calculators/magcalc.shtml)) | — | — |
| **Backlash** | watch the star field while the STM32 reverses each axis | Android web plausible; better afocal (~2″/px) | finder ~1–2′; afocal at 75×: arcseconds | M | none found |
| **Tracking / PE** | afocal star track 10–20 min, log centroid | needs a rigid clamp | arcseconds | M | PHD2 (not phone) |
| **Collimation (Cheshire/cap)** | phone at the focuser, detect circles, show offsets | web OK (room light) | good for f/5 visual `[unverified]` | M | overlay apps, Rigel Wi-Fi Aline, Ocal; **no automatic phone analyser found = gap** |
| **Defocused donut** | afocal 10 mm, fit the shadow offset → which screw | web OK on bright stars | ≳ 1′ misalignment `[unverified]` | M | none on phones |
| Focus aid (Bahtinov) | FFT/Hough on spikes | web OK | repeatable | M | BahtiFocus (NINA) |
| **Horizon mask** | sweep phone, tap skyline, DeviceOrientation | web OK | ~1–3° (correct with solved azimuth) | L–M | Stellarium panoramas |
| Sky quality | calibrated zenith frame | RAW preferred | uncalibrated errors up to ~2 mag | M | Dark Sky Meter; **cheap win: solver star count / limiting mag as an index** |
| Afocal Moon/planet stacking, bright-DSO EAA | clamp + video stacking (+ derotation) | web OK for Moon/planets; DSO needs native | Moon/planets good | H | AstroShader, DeepSkyCamera, NightCap |

## 5. Phone compute
- **WebGPU:** on by default in Safari 26 (some device limits `[unverified]`) and
  in Chrome Android 12+ on recent GPUs. WebGL2 as fallback. WKWebView GPU had
  caveats (relevant to Capacitor).
- **Live stacking:** register on the CPU (ms), warp + accumulate on the GPU (one
  pass). 4–12 MP every 1–10 s is trivial. Derotation = the rotation term from the
  match.
- **USB astro cameras:** WebUSB **blocks the UVC video class**; ZWO uses a vendor
  class with a closed SDK; iOS has no WebUSB → **native only, defer**.
- **Battery/thermal (2 h):**
  - camera on only while solving;
  - red, dim UI;
  - power bank with strain relief;
  - solve at reduced resolution;
  - cold nights cut battery capacity 20–40%;
  - stop below 10%.

## 6. Smart setup flow (STM32 + phone only)
0. **Once per phone/bracket:** seat the phone, lock infinity focus, choose
   the 1× or 2× lens, calibrate the boresight in the 10 mm eyepiece, and
   optionally sweep the horizon.
1. **Level:** bubble on the phone; target ≤ 0.5° (AN/AW absorb the rest).
2. **Rough north:**
   - Hold the phone away from the tube; heading + declination.
   - Point the tube north and level; the STM32 zeroes the encoders.
   - This is SynScan "North Level", expected error 3–10°.
3. **Auto-align:**
   - Slew to 3 (fast) or 6 (robust) points at 30–70° altitude, spread in
     azimuth, > 30–40° from the Moon, outside the horizon mask.
   - At each point: expose → extract → solve.
   - Show star count and residuals live.
4. **Fit** 4–6 terms; reject > 3σ; ask for an extra point if RMS > 0.3°;
   store per site/session.
5. **GoTo** model-corrected, always the **same final approach direction**
   (backlash; the measured value feeds the STM32).
6. **Recenter:** solve → offset from boresight → correction slew; loop until
   < 0.1°. Optionally add the point to the model.
7. **Optional:** collimation (Cheshire, then donut), backlash/tracking
   measurement, sky-quality index.

### Accuracy budget
| Item | Value |
|---|---|
| Need: 25 mm (30×) TFOV | ≈ 1.7° → within ±0.6° |
| Need: 10 mm (75×) TFOV | ≈ 0.69° → within ±0.25° |
| Solve precision | 0.005–0.01° |
| Bracket flex over altitude | 0.05–0.2° `[design-dependent]` |
| Boresight calibration | ~0.03–0.05° |
| 6-point model residuals (cheap alt-az gears) | 0.1–0.3° `[unverified]` |
| **After model** | ~0.15–0.4° → in the 25 mm field, usually in the 10 mm |
| **After one recenter** | **~0.05–0.15°** → reliably centred in the 10 mm, better than StarSense |

## 7. Recommendation
1. **One PWA, pluggable `FrameSource`.** Detection, solve, model, UI and the
   STM32 link are shared, running in a Web Worker (WASM, single-threaded).
2. **Solver:**
   - tetra3rs via `wasm-pack`; fall back to porting cedar-solve matching
     (Apache-2.0).
   - Pre-generated wide-field DB (20–70°, mag ≤ 6, a few MB).
   - Own simple extractor.
   - Tracking mode using the encoder prior.
3. **De-risk the camera in one evening:**
   - A diagnostics page dumps `getCapabilities()` / `getSettings()` on target
     phones.
   - Try manual max `exposureTime`, `focusDistance:0`, and stacks of 8–30
     frames; count stars vs the catalogue at Bortle 5.
   - **≥ 10 stars reliably on Android Chrome → web-first on Android.**
   - **iOS → Capacitor + custom Camera2/AVFoundation plugin in phase 2.**
4. **Hardware:** 3D-printed shoe cradle with a shield (optional 45° mirror) +
   NexYZ-type clamp for afocal work.
5. **Order by value/effort:**
   1. Boresight + auto-align.
   2. Solve-and-recenter.
   3. Level and compass seeding with WMM.
   4. Backlash → STM32 compensation.
   5. **Collimation assistant** (a market gap).
   6. Horizon mask.
   7. Afocal Moon/planet stacking.
   8. SQM index.
   9. USB cameras deferred.

**Test to resolve:**
- the real Chrome Android `exposureTime` max and star yield;
- whether tetra3rs builds for wasm32;
- DB size for 20–70° at mag 6;
- bracket flex at the Discovery's altitude extremes;
- Discovery backlash as seen by the STM32.
