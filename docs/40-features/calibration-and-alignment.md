# Calibration & alignment methods

> The user's top priority: help calibrating the telescope, GoTo and tracking.
> Source: landscape research (2026-11). `[unverified]` marks claims not checked
> against a primary source.

Mount context:

- **Sky-Watcher Discovery 150 (old, non-WiFi, alt-az, Newtonian)** — no polar
  alignment (unless on a wedge). Calibration = star alignment / pointing model,
  leveling, backlash, collimation, field-rotation awareness.
- **iOptron CEM25P (equatorial)** — polar alignment, PEC, guiding calibration,
  meridian handling all matter.

## 1. Polar alignment (CEM25P)

| Method | Needs | How it works | Typical accuracy | Notes for us |
|---|---|---|---|---|
| Polar scope reticle | Polaris visible | Put Polaris at computed hour angle on reticle | 2–5′ | Easy win: "Polaris clock" screen in app |
| Hand-controller PA (SynScan / iOptron Quick/Iterate) | star alignment done | GoTo star, mount offsets by computed PA error, user centers with bolts | 2–10′ | Firmware-only, no camera |
| Drift alignment | eyepiece/camera, time | Watch Dec drift near meridian (az) and east/west (alt) | <1′ | Slow; no solver needed (PHD2 automates) |
| SharpCap-style | camera near pole | 2 solves ~90° apart in RA → RA axis | ~30″ | Needs pole view |
| iPolar / PoleMaster | dedicated polar camera | Solves pole region | 30″–1′ | Extra hardware |
| **Three-point (Ekos PAA, NINA TPPA, ASIAIR)** | camera + solver, motorized RA | 3 solves along RA from *any* sky region; live refresh while adjusting | 10–30″ | **Best match for us** |
| ASIAIR All-Sky / Seestar EQ | solver | 3-point variant, no pole view | 30″–1′ | UX benchmark |

### Three-point math

Three solved unit vectors `v1, v2, v3` at different RA (Dec fixed). RA axis
`n = normalize((v2−v1) × (v3−v1))`. Compare `n` with the true pole precessed to
JNow (optionally refraction-corrected). Decompose the error into alt/az using
latitude + LST. During adjustment re-solve each frame and assume the RA axis
moves rigidly (Ekos "plate-solve refresh"). **Restore tracking on exit**
(NINA TPPA has a known bug where it doesn't).

## 2. Star alignment & pointing models (both mounts)

- **SynScan 1/2/3-star**: 2 stars → rotation matrix; 3 stars → plus
  non-orthogonality. "Brightest Star" and "North Level" are UX shortcuts for
  the first reference. *North Level* (level tube, point north, then one star) is
  a great quick start for the AZ Discovery.
- **Sync-point models**: EQMOD/INDI *Nearest* (local correction from nearest
  sync), INDI *Built-in* (triangulated mesh, affine per triangle), INDI *SVD*
  (best-fit rotation, Markley — field reports favour it for alt-az),
  SynScan *PAE* (local corrections around centered objects).
- **Physical TPoint-style models** — least-squares fit of physical terms from
  N ≥ 6 points (OnStep, 10Micron, TheSkyX):
  - EQ (CEM25P): IH, ID (index), CH (cone), NP (HA/Dec non-perpendicularity),
    MA, ME (polar misalignment), TF (tube flexure), DAF (Dec-axis flexure).
  - Alt-az (Discovery): IA, IE, CA (collimation), NPAE, AN, AW (az-axis tilt =
    *how badly the tripod is levelled*), TF.
  - **Recommendation:** implement the 6-term alt-az and 7–8-term EQ model in
    firmware (tiny least squares, fine on Cortex-M4F/M7). Input = plate-solve
    syncs or manual centering. Report RMS and each term. Translate AN/AW into
    "tripod is 0.4° low toward NE".
- **Plate-solve auto-alignment** (StarSense AutoAlign, SynMatrix, Seestar,
  10Micron model maker): after rough setup, slew to 3–10 automatically chosen
  points spread in az/alt (avoid zenith on alt-az), solve each, fit model.

References: TPoint terms —
https://www.bisque.com/wp-content/cs-content/help/theskyxsaeandpro/Appendix_L_The_Pointing_Terms.htm ,
https://rct.wku.edu/kittpeak/Pointing/terms.html ;
INDI SVD plugin https://indilib.org/api/SVDMathPlugin_8cpp_source.html

## 3. Tracking calibration

- **PEC training (CEM25P)** — record guide corrections over ≥ 1–2 worm periods
  synced to worm phase/index, average, play back as rate offset. CEM25P has PEC
  in its own firmware but **v2.5 has no serial PEC commands** (HC menu only) →
  guide the user through the HC menu, or do PPEC-style prediction in our guider. The
  Discovery has no PEC.
- **Backlash calibration** — guided wizard: center star, nudge opposite way,
  count steps until it moves (or PHD2 Guiding Assistant style). Per-axis
  compensation + "final GoTo approach direction" setting (SynScan has it).
  Especially important on the Discovery's cheap gears.
- **Guiding calibration (PHD2-style)** — step RA out/back, Dec out/back until
  ~25 px travel; compute angles + rates; scale RA by cos(Dec) when reusing;
  flip after meridian flip; warn if non-orthogonal > ~10°. Step-size calculator
  from focal length and pixel size.
- **Refraction / King rate** tracking for long unguided runs (OnStep).
- **Field rotation (Discovery, alt-az)** — keep subs short (< ~30 s depending on
  position); live stacking with de-rotation is the key feature for alt-az users.

## 4. Collimation (Discovery 150 is a Newtonian)

- Laser (barlowed laser removes focuser-tilt sensitivity), Cheshire/sight tube,
  defocused-star test.
- Software: MetaGuide (Windows, in-focus diffraction analysis), SkyWave (AI
  wavefront from defocused stars, desktop), concentric-circle overlay apps,
  Rigel Aline video eyepiece.
- **Opportunity:** no mature phone app does defocused-star donut analysis. Fit
  inner (secondary shadow) and outer donut circles → offset vector → "turn
  screw N ¼ turn". Plus a concentric-circles overlay for phone-at-focuser.

## 5. Focus

- Bahtinov mask analysis (center-spike offset vs side-spike intersection).
- HFR/HFD/FWHM V-curve: 7–11 samples, hyperbola fit (Ekos *Linear 1 Pass*,
  NINA *Hocus Focus*), approach minimum from one direction, triggers on
  temperature Δ, filter change, HFR rise, after meridian flip.
- Split: focuser motor + backlash in firmware; image analysis on phone/companion.

## 6. UX lessons

- Smart scopes (Seestar, DWARF, Vaonis) hide "alignment" entirely: one
  **Start** button → level check → solve → focus → go. Errors are phrased as
  actions ("Move to an open area of sky").
- Proposal: **Guided mode** (one-button) + **Expert mode** (see terms, RMS,
  per-point residuals, redo individual points).
