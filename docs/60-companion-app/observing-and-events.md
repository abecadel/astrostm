# Companion app: guided observing, visual tools, seasonal events

> Research date 2026-11-29. `[unverified]` = not confirmed, `[bg]` = background
> knowledge. App structure, MVP and device integration:
> [app-concept.md](app-concept.md). Maps/sky data: [maps-and-sky.md](maps-and-sky.md).

## 1. Location-first: how others do it, and our design

**Others:** planetarium apps (SkySafari, Stellarium, Sky Tonight) ask for GPS once
and cache it, with manual/city fallback; SkySafari/SkyPortal push location and
time to the mount; Seestar/DWARF take it from the phone. Clear Outside, Scope
Nights (7 sites), TPE, PhotoPills support planning for a *future* pinned spot.
**Nobody builds a full location profile** (Bortle + horizon + timezone +
elevation + typical seeing). Planetarium apps work offline; weather apps don't.

**Ours:**
- First launch: "Use my location" (approximate is enough) or "Pick on map /
  search" → saved **Site**.
- Site profile, auto-built and offline-capable: lat/lon, elevation (DEM),
  timezone (offline tz boundaries), SQM/Bortle (our VIIRS layer), DEM horizon
  mask + optional phone-compass panorama sweep, nearest forecast grid cell.
- Sites private by default ("Home garden", "Bory Tucholskie dark site").
  Sharing is explicit and fuzzed.
- On mount connect → lat/lon/elev/UTC/horizon mask synced automatically.

## 2. "Help me observe tonight": who does what

| App | Feature | Ranking |
|---|---|---|
| **SkySafari 7/8 Pro** (~$20–35 + optional sub) | Tonight/Events, Tonight's Best, lists, logs, mount control | curated, altitude/time `[unverified]` |
| **Celestron SkyPortal** (free) | **Sky Tour** + **audio commentary** (~4 h), GoTo | visibility + curated brightness |
| SynScan / NexStar HC | Tour mode | fixed catalogue above horizon (our 150P has this) |
| Sky Tonight / Star Walk | Visible Tonight, stargazing index, calendar, AR | brightness + altitude; mostly paywalled |
| Stellarium | What's Up, Astronomical Calculations | altitude/magnitude filters |
| **SkyTools 4 Visual** (Windows, $99.95–179.95) | **Nightly Planner with a contrast model per eyepiece × scope × sky** | physical visibility model, the gold standard |
| Telescopius | targets for date/location, "best" sort | altitude, size, magnitude |
| Seestar / DWARF | auto recommendations, one-tap Plan | altitude, FOV fit, brightness |
| Deep-Sky Planner 9 / AstroPlanner | plans, ratings, logs, ASCOM | SkyTools-like rating `[bg]` |

### Our ranking (simplified SkyTools model, on the phone)
1. **Geometry:** above the *local* horizon mask; altitude (> 30° preferred);
   transit inside the astro-darkness window (nautical OK for bright objects).
2. **Sky:** site SQM, adjusted for moon (Krisciunas–Schaefer) and airmass.
3. **Equipment fit:**
   - Visual: magnification, exit pupil, true FOV from scope + eyepieces; contrast
     of object surface brightness vs sky at the best eyepiece (Blackwell/Clark).
   - Imaging: FOV fit, pixel scale, alt-az field-rotation sub limit.
4. **Conditions** in the object's window (cloud, transparency; seeing for
   planets/doubles).
5. **Novelty:** not yet logged, or program progress.
6. **Human output:** "Tonight 19:10–02:40, Moon sets 23:05. Top 10 for your 150P
   with 25 mm (30×) and 10 mm (75×) from a Bortle 5 garden."

### Discovery 150P sanity numbers
| | |
|---|---|
| Magnification | 25 mm → 30× (exit pupil 5 mm, ~1.7° TFOV at 52° AFOV); 10 mm → 75× (2 mm, ~0.7°); practical max ~250–300× |
| Limiting magnitude | ~13 in a dark sky; ~12–12.5 from Bortle 5 (rule of thumb) |
| Dawes limit | ~0.77″ |
| Imaging FOV | APS-C 1.80°×1.19°; IMX533 0.86° |
| Pixel scale | 3.76 µm → 1.03″/px |
| Field rotation | ω = 15.04″/s·cosφ·cosAz/cosAlt → subs of seconds to tens of seconds near zenith/meridian at 52°N |

## 3. Guidance at the eyepiece
- **Descriptions/audio:** SkyPortal audio, SkySafari descriptions, but **nobody
  tailors them to your scope** → ours: "In the 150P at 30×, M13 is a round glow;
  at 75× use averted vision to resolve edge stars." Our own text + TTS (no
  licensing issues).
- **Eyepiece suggestion:** only SkyTools computes optimal magnification → ours too.
- **Star-hop:** SkySafari draws Telrad/finder circles but no automatic hop path
  `[unverified]`. **Automatic star-hop path generator** (chain of bright stars
  from an anchor, each step within the finder FOV) = **gap we can fill**.
- **AR finder:** Sky Guide, Star Walk, SkySafari, PhotoPills; StarSense Explorer
  plate-solves through a phone dock for true push-to.
- **Push-to:** astrostm can report pointing from encoders/steps even with
  clutches released `[depends on firmware/encoders]`.
- **Red mode** everywhere, no white splash, screen-awake; just-in-time tips
  ("18 min in red mode, dark adaptation ~70%").
- **Simulated eyepiece view:** HiPS cut-out degraded by sky brightness and the
  contrast model, so it shows a realistic faint smudge rather than a Hubble image.
  Differentiator.

## 4. Visual tools landscape

| Tool | Platform/price | Visual strengths | Weakness |
|---|---|---|---|
| SkySafari 7/8 Pro | iOS/Android | huge DB, lists, logs, circles, mount control | not equipment-aware; manual star-hop |
| Stellarium | GPL desktop, freemium mobile | Oculars plugin, What's Up | not a planner |
| Sky Tonight / Star Walk 2 | freemium | friendly | beginner-depth, paywalled |
| SkyTools 4 Visual | Windows | per-eyepiece visibility, logs | Windows, dated UI |
| Deep-Sky Planner / AstroPlanner | desktop | plans, ratings, ASCOM | desktop |
| Telescopius | web/iOS | target lists | imaging-first |
| **Astronomical League programs** | astroleague.org | Messier, Caldwell, Herschel 400, Binocular, Lunar, Double Star | paper/PDF logs |
| Messier Marathon planners | web, SkySafari | optimal order | assume low latitude |
| FOV calculators | Astronomy Tools, Telescopius, Oculars | magnification, exit pupil, TFOV | standalone |
| Logging | SkySafari, DSP, paper; OpenAstronomyLog XML exists | — | fragmented |

**Our visual features:** equipment profiles (scope, eyepieces with AFOV,
Barlow, UHC/OIII filters, observer pupil/experience); per-object class **Easy /
Visible / Challenging / Not tonight** + best eyepiece + time window; programs
(Messier, Caldwell, Herschel 400, Binocular, Lunar with terminator
"tonight the terminator crosses Copernicus", doubles) with progress bars; quick
log (seen, rating, eyepiece, seeing 1–5, transparency, notes), red-mode sketch
canvas, photo, CSV / OpenAstronomyLog export.

## 5. Seasonal & periodic events

### Who does it
| Product | Coverage | Notes |
|---|---|---|
| In-The-Sky.org | full per-location calendar | reuse terms `[unverified]` |
| Time and Date | eclipses with local circumstances, moon | paid API |
| Heavens-Above | ISS, satellites, Starlink, comets | no public API terms |
| NASA Spot the Station | ISS alerts | `[status unverified]` |
| Sky Tonight calendar | phases, showers, eclipses, GRS transits | subscription |
| PhotoPills | moon/MW alignments | photo |
| SeaSky Astronomy Calendar | yearly list | — |
| **IMO Meteor Shower Calendar** | authoritative; 2027 edition out | https://imo.net/files/meteor-shower/cal2027.pdf |
| Comet Watch, COBS planner | comet visibility | COBS Planner API |
| IOTA / Occult | occultations | reuse `[verify]` |
| NOAA SWPC | Kp, aurora | public domain |
| Star parties / clubs | PTMA chapters, Polish star parties, Bieszczady/Izera events | **no unified calendar = gap** (community-submitted) |

### What we compute (φ ≈ 52°N)
- **Dark windows:** new-moon weeks, astro-darkness duration. **No astronomical
  darkness from ~late May to mid/late July at 52°N**: say so and suggest
  nautical-night targets (planets, doubles, bright clusters, NLC).
- **Meteor showers:** Quadrantids (3 Jan 2027, Moon 14%: good), Lyrids,
  η-Aquariids (poor at 52°N), Perseids 2027 (peak 11–12 Aug, Moon ~84%: poor),
  Orionids, Leonids, Geminids, Ursids. Hourly rate ≈ ZHR × sin(h_radiant) ×
  limiting-magnitude factor, plus moon interference. Re-key IMO parameters with
  citation `[verify reuse]`.
- **Eclipses:** 12 Aug 2026 total (Spain) is **already past**. 2027: 6 Feb
  annular (S. America/Africa); **2 Aug 2027 total** (S. Spain, N. Africa, up to
  6 m 23 s near Luxor), partial from Poland (magnitude: compute). Lunar:
  penumbral 20 Feb, 18 Jul, 17 Aug 2027; partial 12 Jan and 6 Jul 2028;
  **total 31 Dec 2028**. Data: NASA/Espenak Besselian elements (credit). Compute
  local circumstances. Eclipse-trip helper with cloud climatology (ERA5).
- **Planets:** oppositions, elongations, conjunctions, Great Red Spot transits,
  Galilean events, Saturn ring tilt (opening after the 2025 edge-on). Compute
  locally; **don't trust hard-coded dates** (Mars ~Feb 2027 `[verify]`).
- **Occultations:** lunar (compute); asteroid (IOTA-ES / Occult / Lucky Star
  `[licence]`).
- **Comets:** elements from MPC / JPL SBDB, ephemerides from **JPL Horizons
  API**, observed magnitudes from **COBS** (appears **NC-SA** → treat as NC).
  Alert only when *observed* mag < ~8–9; predicted magnitudes are unreliable.
- **Noctilucent clouds:** late May–early Aug at 50–60°N, look north in nautical
  twilight.
- **Aurora:** SWPC Kp/OVATION; naked eye usually Kp ≥ 6–7 at 52°N, camera Kp 5;
  still active in 2026–27.
- **ISS/satellites:** CelesTrak + SGP4 (satellite.js, MIT); also a
  **satellite-trail risk** score for imaging (Starlink density).
- **Seasonal sky:** Milky Way core (Apr–Sep, ≤ ~15° altitude at 52°N); zodiacal
  light (evening W Feb–Mar, morning E Sep–Oct); **galaxy season** (Mar–May:
  Leo/Virgo/UMa) vs **nebula season** (summer Cygnus/Sagittarius, winter Orion).
- **Messier marathon:** new moon mid-Mar–early Apr. **A complete marathon is
  impossible at 52°N** (M7, M54, M55, M69, M70 too low before dawn), so plan a
  partial one.
- **Notifications:** opt-in per category, filtered by Site + horizon + weather,
  quiet hours, a few per week max. E.g. "Perseids peak tonight, partly clear
  after 01:00, Moon sets 23:40, radiant 45° at 02:00".
- **Safety:** mandatory solar-filter warning screens for any Sun/eclipse feature.

### Data sources
| Source | What | License | Access |
|---|---|---|---|
| Astronomy Engine | sun/moon/planets, phases, conjunctions, lunar eclipses | MIT | on-device |
| JPL Horizons API | precise comets/asteroids/spacecraft | NASA/JPL public service | https://ssd-api.jpl.nasa.gov/doc/horizons.html |
| JPL SBDB / MPC | orbital elements | MPC free w/ credit | files/API |
| COBS | observed comet mags | credit; **likely NC-SA** | https://cobs.si/help/data_policy/ |
| IMO | shower parameters | © IMO; facts + citation `[verify]` | yearly PDF |
| NASA eclipse (Espenak) | eclipse elements | NASA public, credit | eclipse.gsfc.nasa.gov |
| CelesTrak | TLE/OMM | free, credit | GP API |
| NOAA SWPC | Kp, OVATION | public domain | JSON |
| IOTA / Occult | occultations | `[verify]` | feeds |
| OpenNGC | DSO sizes/mags/SB | CC BY-SA 4.0 | GitHub |
| Hipparcos / Tycho-2 | chart & star-hop stars | ESA, credit | CDS |

## Key sources
https://skyhound.com/nightly_planner.html ·
https://www.celestron.com/pages/skyportal-mobile-app ·
https://space.com/sky-safari-7-pro-app-review ·
https://www.imo.net/meteor-shower-calendar-2027/ ·
https://eclipse.gsfc.nasa.gov/OH/OH2027.html ·
https://ssd-api.jpl.nasa.gov/doc/horizons.html · https://cobs.si/help/data_policy/
