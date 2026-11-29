# Companion app: Earth map ("where & when") + first sky-map notes

> The user's "Google Maps" means the **sky** — the full sky-map study is
> [sky-map.md](sky-map.md). This doc is mainly the secondary Earth/dark-site map.

> Research date 2026-11-29. `[unverified]` = not confirmed; `[bg]` = background
> knowledge without a fetched source. Visual-observing, seasonal events and the
> guided "help me observe" flow are in [observing-and-events.md](observing-and-events.md).

## Bottom line
- **Feasible at near-zero data cost** with an open stack: MapLibre + OSM tiles
  (Protomaps/OpenFreeMap), MET Norway + DWD ICON + ECMWF open data for weather,
  NASA Black Marble VIIRS (CC0) for light, Copernicus DEM for horizons,
  Aladin Lite / WWT + HiPS for the sky.
- **Two traps:** (1) the nicest datasets are **non-commercial** or need permission
  (Falchi 2016 atlas CC BY-NC, lightpollutionmap.info tiles, Open-Meteo free tier,
  some HiPS surveys); (2) **Google Maps ToS forbids caching/offline**, which a
  dark-site app needs → use Google only via navigation deep-links.
- **Market gap:** light-pollution maps exist and are good. Nobody fuses
  darkness × cloud × seeing × moon × **horizon at this spot toward this target**
  × community spots × **hand-off to your own mount**. That fusion is our angle.
- **Recommendation:** one app, not two — the astrostm app gets *Sites/Tonight*
  and *Sky/Framing* tabs.

## A. Ground map — where & when

### Existing products

| Product | Platform / price | Strengths | Gaps |
|---|---|---|---|
| lightpollutionmap.info | web (ads/donor) + app ~€5 | VIIRS 2012–2025 + trend, Black Marble sky brightness, World Atlas 2015, SQM layers, clouds, aurora, offline (app), closest dark site | no forecast fusion, no community, no target/horizon; tiles/API by permission |
| Light Pollution Map – Dark Sky (iOS) | freemium `[unverified]` | overlays, Bortle | same |
| DarkSky International Places | web, free | certified parks (PL: Izera, Bieszczady…) | certified only |
| **Clear Outside** (FLO) | free | 7-day low/mid/high cloud, darkness, ISS, Bortle/SQM | no seeing model, no map search; fog shows 0 |
| Astrospheric | free + Pro | best seeing/transparency | **North America only** |
| Clear Sky Chart | free | classic | CA/US/MX only |
| **Meteoblue Astronomy Seeing** | free 3–7 days | seeing ″, jet stream, worldwide | no map search; paid API |
| 7Timer! | free + JSON API | ASTRO cloud/seeing/transparency | coarse, outages `[2026 unverified]` |
| Windy | free + Premium | multi-model clouds, satellite | no astro scoring |
| Astro Panel | web | multi-model, Europe-friendly | single point `[unverified]` |
| Scope Nights | iOS ~$6.99 | 7-night forecast, dark sites | iOS only |
| **The Photographer's Ephemeris** | Web PRO/iOS | sun/moon/MW on map; **new 10 km seeing/transparency for Europe** | photographer-oriented |
| PhotoPills | ~$10.99 | MW planner, Night AR | no weather/DSO |
| PlanIt Pro | paid | map planner, DEM horizon, VR | photographer-centric |
| Go Stargazing | web | UK spots/events | UK only |
| Telescopius | web + iOS | target planner, framing/mosaic | no site/forecast |
| Seestar Plan / ASIAIR | vendor | scheduled sessions, framing/mosaic | hardware-locked |

**Gaps for Poland/Europe:** no "best spot tonight within X km drive" combining
everything; no astro community spot DB (iOverlander/Park4Night for astro);
scattered European seeing forecasts; nobody hands the plan to the mount.

### Data sources

| Source | What | License | Access |
|---|---|---|---|
| **NASA Black Marble VNP46A4** | VIIRS annual radiance ~500 m | **CC0** / NASA open | LAADS DAAC; render tiles ourselves |
| Falchi 2016 World Atlas | modelled sky brightness, 30″ | **CC BY-NC 4.0** | GFZ form; NC → not in paid app |
| lightpollutionmap.info layers | rendered overlays, query API | **by permission** | email author |
| David Lorenz atlas | modelled tiles | `[unverified]` NC-ish | ask |
| **Own model** | VIIRS × propagation kernel → SQM/Bortle | ours | **recommended** |
| SQM network / GaN-MN / Globe at Night | ground truth | varies / open-ish | calibration |
| Open-Meteo | multi-model cloud, dew, wind | data CC BY 4.0; **free API non-commercial** | paid plan or self-host (AGPL `[verify]`) |
| **MET Norway Locationforecast** | cloud fractions, fog, dew | **CC BY 4.0, commercial OK** | free; User-Agent required; **min cache 3 h outside Nordics (ToS Nov 2026)** |
| **DWD ICON-EU / D2** | 6.5 km / 2.2 km cloud GRIB2 | open incl. commercial `[bg]` | opendata.dwd.de |
| **ECMWF open data** | IFS/AIFS 0.25° | CC BY 4.0 `[bg]` | data.ecmwf.int |
| NOAA GFS | 0.25° | public domain | NOMADS/AWS |
| Seeing | 7Timer! (free), Meteoblue (paid, e.g. ~€400/yr tier), TPE (no API) | — | or own jet-stream index |
| EUMETSAT / Sat24 | satellite clouds | mixed | — |
| Moon/sun/twilight | compute locally (Astronomy Engine, MIT) | — | — |
| **Copernicus DEM GLO-30** | 30 m horizon profiles | free, attribution string required (check commercial clause) | AWS/CDSE |
| SRTM 30 m | DEM fallback | public domain | — |
| **OSM / Overpass** | parking, tracks, viewpoints | **ODbL** (attribution, share-alike on derived DBs) | self-host/Geofabrik (PL ~2 GB) |
| Protected areas | WDPA (NC `[bg]`), Natura 2000 (open) | — | legal-access warnings |
| NOAA SWPC | Kp, aurora | public domain | JSON |
| CelesTrak | TLE/OMM (ISS, Starlink) | free, attribution | satellite.js |

### Features
- **"Best spot tonight" score** per site per hour:
  `Darkness(SQM) × Clear(weighted cloud; low worst, cirrus hurts transparency) ×
  Seeing × MoonPenalty(illum, alt, separation) × Horizon(target alt above DEM
  horizon) × DewRisk × Access(drive time, legality)` → heatmap + "Top 5 within
  90 min" + dusk-to-dawn strip. Ensemble ICON-EU/ECMWF/MET; show model spread as
  confidence.
- **Target-aware:** "M31 clears the ridge at 22:10 from here"; altitude curve;
  **alt-az field-rotation max sub length** (ω = 15.04″/s·cosφ·cosAz/cosAlt) for
  the Discovery; meridian-flip time for the CEM25P.
- **Community spots:** coords, SQM, horizon panorama, parking, ground, power,
  signal, safety, gates/lights, legality, season, ratings, moderation.
- **Offline packs:** basemap, LP tiles, DEM, cached forecast, spots.
- **Navigation hand-off:** Google Maps / Apple Maps / OsmAnd deep links.
- **Alerts:** clear-night for saved sites; aurora (Kp ≥ 6–7 at 52°N).

### Device integration
- Push site lat/lon/elev, UTC, TZ to the box on arrival.
- Send "Tonight's plan" (targets + windows) → auto GoTo next.
- **Horizon mask** (DEM + user) → firmware GoTo safety limit.
- Pre-flight: field-rotation advice (alt-az) / flip time (EQ).
- Post-session: log SQM-from-frames, guiding RMS back to spot DB (crowdsourced
  ground truth nobody else has).

## B. Sky map — "Google Maps of the sky"

| Tool | License / status | Notes |
|---|---|---|
| Google Sky / Sky Map | legacy; Android Sky Map open-sourced 2012 | don't depend on it |
| **Aladin Lite v3** (CDS) | **GPL-3**, active (v3.8.x), WebGL2/WASM | best HiPS viewer, catalogs, SIMBAD, FOV footprints |
| ESASky | ESA web | built on Aladin |
| **WorldWide Telescope** | **MIT**, web engine | HiPS + tours; slower dev |
| Stellarium Web Engine | **AGPL-3** | avoid unless app is AGPL |
| Telescopius / AstroBin | proprietary | framing / plate-solved overlays |
| Legacy Survey viewer | open | deep, partial sky |
| NINA framing, KStars FOV | OSS desktop | reference implementations |

- **HiPS** = HEALPix tiles over HTTP; license **per survey** (`properties` file):
  PanSTARRS DR1 color = ODbL + acknowledgement; DSS2 color = STScI terms
  (commercial restricted `[verify]`); 2MASS public; Mellinger needs permission;
  DESI `[verify]`.
- **Offline:** low-order all-sky pack (orders 0–6, ~100–300 MB `[estimate]`) +
  "download tonight's targets" at high order.
- **FOV overlay** (FOV = 57.3° × sensor/FL; scale = 206.265 × px µm / FL). At
  750 mm: APS-C 1.80°×1.19°, IMX533 0.86°, IMX585 0.86°×0.48°; 3.76 µm →
  1.03″/px. EQ: fixed rotation; **alt-az: show rotation sweep over the session**
  so the crop survives derotation. Mosaic planner N×M + overlap.
- **Tap → GoTo:** resolve via SIMBAD/Sesame or offline OpenNGC (CC BY-SA) →
  J2000 → box → horizon-mask check → slew.

## C. Product / tech

| Concern | PWA | Native (Flutter / React Native) |
|---|---|---|
| GB offline tiles | IndexedDB/OPFS, iOS eviction risk | MBTiles/PMTiles on disk |
| Background location, alerts | weak on iOS | full |
| AR compass | flaky iOS permissions | good |
| BLE/WiFi to ESP32 | Web Bluetooth not on iOS | full |
| Dev speed | fastest | medium |

**→ Native shell** (Flutter + `maplibre_gl`, or React Native +
`@maplibre/maplibre-react-native` `[verify versions]`), sky tab in a WebView.

**Stack proposal**
- Map: MapLibre (BSD-3) + **Protomaps PMTiles** self-hosted (R2/S3); OpenFreeMap fallback.
- LP layer: own pipeline Black Marble → propagation → SQM/Bortle PMTiles,
  validated vs SQM-LE/GaN; Falchi only via licence or in a non-commercial build.
- Horizon: Copernicus GLO-30 (PL ≈ 40 tiles), ray-march 360 az × 30 km.
- Weather backend (FastAPI/Go): ICON-EU/D2 every 3 h, ECMWF every 6–12 h, MET
  per point (respect 3 h cache) → 0.05° Central-Europe grid → tiles + point JSON.
  Alternative: Open-Meteo commercial plan.
- Seeing: 7Timer! + own jet-stream index (experimental); Meteoblue later.
- Spot DB: PostgreSQL/PostGIS (Supabase for MVP), photo storage, moderation.
- Sky: Aladin Lite (GPL — clarify with CDS) or **WWT (MIT)**; OpenNGC;
  Astronomy Engine.
- Device link messages: `setSite`, `setTime`, `setHorizonMask`, `loadPlan`, `goto`.

**Legal pitfalls:** NC data (Falchi, Open-Meteo free, Meteoblue free, DSS2?,
Mellinger, WDPA) — even "app bundled with hardware" is arguably commercial ·
Google Maps ToS (no caching/offline, no mixing with other maps; since Mar 2025
per-SKU free caps) · OSM ODbL (keep user spot DB a separate collective work —
get legal advice) · GPL/AGPL viewers · exact attribution strings (Copernicus,
MET, DWD, ECMWF) on an "About data" screen · don't scrape lightpollutionmap.info.

**Privacy:** private / friends / public spots; fuzz public coords (~500 m)
until verified; never auto-publish session GPS; strip photo EXIF; EU (GDPR) hosting.
**Access & safety:** Polish national parks often ban night off-trail entry;
Lasy Państwowe forest roads often closed to cars → warnings, no routing there,
disclaimer.

**Monetisation:** free with the device; optional Pro (~€2–4/mo: ensemble,
seeing, alerts, offline regions, horizons); dark-sky tourism partnerships;
never sell spot data.

## MVP (map/sky part, ~8–12 weeks one dev `[estimate]`)
1. MapLibre + OSM + own VIIRS SQM/Bortle layer (PL + neighbours) + DarkSky places.
2. Tap location → night strip (cloud L/M/H from ICON-EU + MET, moon, darkness, score).
3. "Best within N km tonight" (straight-line, OSRM later).
4. Private saved spots + notes + horizon photo + DEM horizon.
5. Target planner (~300 DSOs): altitude vs local horizon, moon separation,
   field-rotation limit / meridian time.
6. FOV overlay at 750 mm (Aladin/WWT) + "send to mount".
7. Device sync: site, time, horizon mask, plan.
8. One offline region pack.

Phase 2: public community spots, seeing index, alerts, aurora/ISS/Starlink
layers, mosaic planner, crowdsourced SQM uploads.

## Risks
| Risk | Sev | Mitigation |
|---|---|---|
| Own LP model inaccurate | Med | calibrate (SQM-LE, GaN), label estimate, ask GFZ for licence |
| European seeing unreliable | Med | "experimental", model spread, user reports |
| Upstream terms change (MET Nov 2026, OpenFreeMap) | Med | own backend, self-hosted tiles |
| GPL/AGPL viewer contamination | Med | WWT (MIT) or CDS clarification |
| Community DB cold start / spam / doxxing | High | seed with DarkSky + OSM viewpoints, private by default, moderation |
| Scope creep | High | ground-map MVP first |
| iOS background/BLE | Low–Med | native app, server push |
| Liability (night driving, trespass) | Med | warnings, disclaimer |

## Not verified
Telescopius pricing · Google Sky web status · 7Timer 2026 uptime · Lorenz
licence · Open-Meteo paid prices / server licence · DSS2/Mellinger/DESI HiPS
commercial terms · Astro Panel · WDPA licence.

Key sources: https://www.lightpollutionmap.info/help.html ·
https://open-meteo.com/en/terms · https://docs.api.met.no/doc/TermsOfService ·
https://content.meteoblue.com/en/business-solutions/weather-apis/pricing ·
https://photoephemeris.com/en/articles/new-seeing-and-transparency-forecasts ·
https://developers.google.com/maps/billing-and-pricing/march-2025 ·
https://docs.protomaps.com/basemaps/downloads ·
https://github.com/cds-astro/aladin-lite · https://worldwidetelescope.org/about/ ·
https://alasky.cds.unistra.fr/Pan-STARRS/DR1/color-i-r-g/properties
