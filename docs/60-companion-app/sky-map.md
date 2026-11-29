# "Google Maps of the sky" — survey & design

> Research date 2026-11-29. This is the **primary meaning** of the user's
> "Google Maps for astrophotography" (see [requirements](requirements.md)).
> `[unverified]` = not confirmed, `[approx]` = engineering estimate. Earth/dark-site
> map is secondary: [maps-and-sky.md](maps-and-sky.md).

## Summary
- **The parts exist, but nobody has put them together.** Group 1 (Aladin Lite, ESASky, WWT,
  legacysurvey.org) has the true Maps feel — fluid deep zoom on real survey
  imagery (HiPS) — but they're research tools: no mount, no observing workflow,
  no clean chart. Group 2 (SkySafari, Stellarium, Sky Guide, Star Walk) are
  planetariums with telescope control but pasted-in thumbnails. **Stellarium
  Web/Mobile** comes closest to both. **ASIAIR/Seestar** prove the
  hardware-bundled sky atlas pattern.
- **Biggest unclaimed feature: turn-by-turn star-hopping ("Directions").** KStars
  has a buried, buggy A* hopper; Star-Hop Maker, BAA Hopper, Cedar Aim are niche.
  Nobody routes sized to *your* finder/eyepiece and **checks each hop live
  against mount encoders**. astrostm can.
- **Licensing decides the stack:** Aladin Lite GPL-3, Stellarium Web Engine
  AGPL-3 + CLA, WWT MIT. **DSS plates are CC BY-NC-SA (MAST)** → commercial use
  needs STScI permission. Free/OSS app = low risk; bundled commercial app needs care.
- **Recommendation: hybrid** — own native chart + mount layer (Flutter + GPU
  shaders, Rust/C++ core) + own minimal HiPS tile loader. Aladin Lite in a
  WebView only as a GPL v0 prototype; WWT (MIT) as permissive fallback.
- **Effort:** MVP ~11–15 dev-weeks; v1 with star-hop, framing, field rotation,
  offline packs +11–13 weeks `[approx]`.

## 1. Google Maps → sky

| Google Maps | Sky equivalent | Who does it | Gap for astrostm |
|---|---|---|---|
| Smooth pan/zoom, continuous LOD | whole sky → ~1″/px, HiPS orders 0→9+ | Aladin Lite, ESASky, WWT, legacysurvey, Stellarium Web | phone planetariums jump/paste thumbnails; few blend chart + imagery |
| Satellite view | DSS2 colour, PanSTARRS, DESI Legacy, 2MASS, Mellinger, Gaia sky | Aladin, ESASky, WWT, Stellarium | commercial licensing (§4) |
| Map view | clean chart: stars by mag, DSO symbols, lines, boundaries, grids | Cartes du Ciel, SkySafari, SkyTools, KStars, TriAtlas | survey viewers lack a chart; planetariums lack imagery under it |
| Terrain view | horizon panorama, user horizon | Stellarium landscapes, KStars, NINA horizon files | **horizon capture by sweeping the mount + encoders — unique** |
| Layers | constellations, Messier/NGC/IC/Sh2/Abell/LBN, doubles, variables, MW, ecliptic, grids | all planetariums; Aladin via VizieR | easy; **Polish names rare** |
| Moving objects | planets, Moon, comets, asteroids + trails | SkySafari, Stellarium, KStars | standard (JPL/MPC) |
| **Traffic** | satellites (ISS, Starlink) | SkySafari, Stellarium plugin, Heavens-Above | **"will a satellite cross my frame in 10 min?"** under-served |
| Light-pollution | limiting mag/SQM, Moon glare fades stars | Stellarium Bortle slider, SkySafari | tie automatically to the user's site + Moon |
| Search + autocomplete | names, IDs, coords, **Polish** ("Wielki Wóz", "Mgławica Oriona") | Stellarium, SkySafari, Aladin (Sesame) | Polish w/ diacritic folding, aliases M42=NGC 1976 |
| Explore nearby | ranked objects in/near view | SkySafari partial, Telescopius, ESASky | ranked for your scope/sky/time |
| Place pages | card: image, data, visibility, user photos/notes | SkySafari, Sky Guide, Telescopius, AstroBin | merge own log + images + tonight graph |
| **Directions** | **star-hop route** from bright anchor, hops ≤ FOV | KStars Star Hopper, Star-Hop Maker, BAA Hopper, Cedar Aim, CelestialMCP | **none mainstream; none with live encoder validation — flagship** |
| Blue dot | live telescope reticle | SkySafari, Stellarium+, KStars, ASIAIR | add **uncertainty ellipse** from alignment residuals |
| Street View | simulated eyepiece / camera frame | Stellarium Oculars, SkySafari FOV, Telescopius/ASIAIR/Seestar framing | realistic tappable eyepiece render |
| Time slider | scrub time, rise/set, frames | all; Sky Guide UX excellent | add **field-rotation sweep** + horizon blockage over time |
| Saved lists | observing lists | SkySafari, SkyTools, Telescopius | sync with mount queue ("GoTo next") |
| Offline maps | sky packs | Stellarium Mobile, SkySafari, Aladin Desktop | per-region HiPS packs ("Cygnus at order 7") |
| Share location | deep link | Aladin, legacysurvey, ESASky, Stellarium Web URLs | `astrostm://sky?ra=&dec=&fov=&t=&survey=&frame=` |
| Layers menu | base chips + toggles | Aladin, ESASky | phone planetariums bury it |

### Star-hop "Directions" algorithm (proposal)
Prior art: KStars A* (bug #490159: hangs on big hops), Star-Hop Maker (desktop +
Android viewer), BAA Hopper applet, Cedar Aim (live push-to), CelestialMCP
greedy `getStarHoppingPath` (open source), Star Hop Trainer Pro. No
peer-reviewed paper found `[unverified]`; it's a shortest-path problem.

1. **Nodes:** stars ≤ finder limit (red-dot: naked eye ~4–5 from Polish suburbs;
   25 mm on 150P: ~11), plus **asterisms/pairs as composite nodes** (humans hop
   between patterns).
2. **Edges:** separation ≤ k·FOV, k ≈ 0.7.
3. **Cost:** hops + penalty for featureless destination fields + low altitude.
4. **Search:** A* with angular-distance heuristic; start = brightest visible
   star near target.
5. **Instructions:** each hop rendered as the eyepiece view in correct
   orientation (Newtonian: rotated, not mirrored; diagonal: mirrored). "Move
   1.2° toward 10 o'clock; you'll see a triangle of 7th-mag stars."
6. **Live:** encoders show "you are here" on the route and confirm each hop
   (like re-routing).

Scales: Telrad-style rings 0.5°/2°/4° for the finder; 25 mm → 30×, ~1.7° TFOV;
10 mm → 75×, ~0.67° `[approx]`.

## 2. Products

| Product | Platform / price | Imagery / engine | Scope control | Maps feel? |
|---|---|---|---|---|
| Stellarium desktop | free GPL-2+ | OpenGL, Gaia to ~18, HiPS | ✓ | close (desktop) |
| **Stellarium Web** | free | SWE (C→WASM, **AGPL-3 + CLA**), Gaia, HiPS | ✗ | **yes** |
| **Stellarium Mobile / Plus** | free / Plus ~$18.99 | same engine (proprietary, Noctua); Plus to mag 22 + DSS | Plus: NexStar/SynScan/LX200 | good |
| SkySafari 8 Pro | ~$49.99 + Premium IAP | proprietary; 100M+ stars, plate-solves imports, Alpaca camera | **best** | chart-first |
| Sky Guide | iOS, free + PRO | Metal, AR, great time scrub | ✗ | polished, not deep |
| Star Walk 2 / Sky Tonight | freemium | AR | ✗ `[unverified]` | consumer |
| KStars | free GPL | Qt, DSS overlays, Ekos, Star Hopper | ✓ INDI | chart + imaging |
| Cartes du Ciel | free GPL | canonical chart, DSS, OpenNGC outlines | ✓ | map view |
| **Aladin Lite v3** | free **GPL-3** | Rust/WASM + WebGL2, any HiPS, many projections | ✗ | **reference satellite view** |
| ESASky | free | Aladin-based, mission footprints | ✗ | yes |
| **WWT** | free **MIT** | TS/WebGL, HiPS + TOAST, tours | ✗ | yes (slower dev) |
| Google Sky | **discontinued Aug 2024** in Maps; Earth Pro downloads end 25 Jun 2027 | — | — | the original inspiration |
| legacysurvey.org viewer | free | Leaflet deep zoom DR10/SDSS/unWISE | ✗ | best depth, partial sky |
| Telescopius | web/mobile | DSS, framing, mosaics, lists → ASIAIR | ✗ | partly |
| AstroBin | freemium | plate-solved user images | ✗ | no (but image library) |
| **ASIAIR / Seestar atlas** | bundled | chart + DSS, framing, mosaic | own HW | **closest analogue to us** |
| SkyTools 4 | Windows | eyepiece/finder views, best lists | ✓ | planner |
| TriAtlas, Ad Astra, **HelloUniverse** | iOS | HelloUniverse embeds Aladin Lite (proves WebView path) | ✗ | HelloUniverse yes |
| AR apps | phones | compass error ~5–10° | mostly ✗ | no |

## 3. Technology

### HiPS / HEALPix / MOC
- HiPS 1.0 = IVOA Recommendation (2017): image tiles, **catalog tiles**
  (progressive TSV, brightest first — the sky's vector tiles), cubes;
  `NorderK/DirD/NpixN.jpg`, `properties`, `Allsky` preview.
- Order k → 12·4^k tiles, 512² px each:

| Order | Tiles | Pixel scale | Full sky @ ~30 KB/tile `[approx]` |
|---|---|---|---|
| 3 | 768 | ~51″ | ~23 MB (Allsky) |
| 4 | 3,072 | ~26″ | ~90 MB |
| **5** | 12,288 | ~13″ | **~370 MB — sensible offline default** |
| 6 | 49,152 | ~6.4″ | ~1.5 GB |
| 7 | 196,608 | ~3.2″ | ~6 GB (10°×10° region ≈ 50–80 MB) |
| 9 | 3.1 M | ~0.8″ | ~95 GB (DSS2 native) |

- Framing previews at 750 mm need only order 5–6.
- **MOC** = survey footprints → use PanSTARRS (Dec > −30°) / Legacy where
  covered, fall back to DSS elsewhere.

### Engines
| Engine | Licence | Strengths | Weaknesses |
|---|---|---|---|
| Aladin Lite v3 | **GPL-3** (CDS invites contact) | best HiPS, projections, catalogs, MOC, mobile | GPL spreads to app; WebView bridge; no planetarium features |
| WWT WebGL | **MIT** | permissive, HiPS + TOAST | less active, heavier |
| Stellarium Web Engine | **AGPL-3** + CLA | full planetarium | strongest copyleft, big C codebase |
| Native Metal/Vulkan/GLES | ours | best perf/battery/offline | most effort, 2 platforms |
| **Flutter + FragmentShader (Impeller) + ffi core** | ours | one codebase, GPU, ~50k sprites @ 60 fps `[approx]` | large textures need care; use `drawVertices`/`drawAtlas` |
| Godot / Unity / Skia | MIT / proprietary | GPU, shaders | heavy runtime, UI integration |

### Star catalogs per zoom
| Limit | Stars | Source | Size (~8–10 B/star) |
|---|---|---|---|
| V ≤ 6.5 | ~9k | BSC / Hipparcos | < 100 KB |
| V ≤ 8 | ~40k | Hipparcos | ~0.4 MB |
| V ≤ 10 | ~300–350k | Tycho-2 | ~3 MB |
| V ≤ 12 | ~2.5–3 M | Tycho-2 + Gaia DR3 / UCAC4 | ~25–30 MB |
| V ≤ 15 | ~30–40 M | Gaia DR3 / UCAC4 | ~300–400 MB |

150P visual limit ~13.5 (dark) → **mag 12 offline + mag 15 for selected areas**;
for imaging, use HiPS imagery instead of vector stars.

⚠ **Gaia licence conflict between our two research passes:** this pass found
the Gaia catalog "open and free with credit ESA/Gaia/DPAC" (no NC), and Gaia sky
*images* CC BY-SA 3.0 IGO; the earlier [OSS survey](../30-landscape/open-source-software.md)
reported CC BY-NC 3.0 IGO. **Verify on
https://www.cosmos.esa.int/web/gaia-users/license before shipping anything
Gaia-derived.**

### DSOs, constellations, names
- **OpenNGC** CC BY-SA 4.0, incl. `outlines/` (licence of outlines `[unverified]`).
- Sh2, LBN, LDN, Abell, Barnard via VizieR (facts, cite).
- **IAU boundaries** public (VizieR VI/49). Constellation *lines*: draw our own
  from HIP IDs (facts) — Stellarium sky cultures have per-culture licences.
- **Polish names:** Stellarium `po/pl.po` (GPL/CC per file), in-the-sky.org
  translation table, or curate ourselves from Polish Wikipedia (CC BY-SA,
  attribute): Mgławica Oriona, Galaktyka Andromedy, Plejady, Gromada Podwójna
  w Perseuszu…
- **Milky Way:** Gaia sky map CC BY-SA 3.0 IGO as base; Mellinger needs
  permission; vector isophotes for the chart.

### Projections, frames, refraction
- Gnomonic (TAN, FOV ≤ ~60°) for star-hops/eyepiece; stereographic (STG)
  planetarium default; orthographic (SIN) globe look.
- ICRS internally; **horizon-up** (alt-az 150P) vs **north-up** (CEM25P/imaging).
- Refraction (Saemundsson/Bennett, ~35′ at horizon, ~1′ at 45°): display + mount
  pointing only, never catalog.
- 52°N: Polaris at 52°, circumpolar Dec > +38°, no astronomical darkness
  ~late May–late July → twilight shading on the time slider.

### Phone performance budget
- 60 fps (< 16 ms): stars ~2 ms (instanced), tiles ~4 ms, labels ~3 ms.
- Textures ≤ ~150–250 MB; 512² RGBA = 1 MB → 128–200-tile LRU or ETC2/ASTC
  (0.25 MB). Low-end Android kills apps > ~300–500 MB.
- Star LOD cap ~20–50k sprites, HEALPix spatial index.
- Disk LRU 1–2 GB; prefetch ring + **along the GoTo path**.
- **Red mode = final-pass luminance→red shader**, not a tint; black UI.

## 4. Licensing matrix (imagery, catalogs, code)

| Data | Terms | Free/OSS app | Commercial / bundled |
|---|---|---|---|
| **DSS/DSS2** | MAST: **CC BY-NC-SA 4.0**; STScI: commercial needs written permission | ✓ credit | **needs STScI permission** |
| CDS DSS2 colour HiPS | HiPS ODbL, inherits DSS copyright | ✓ dual credit | DSS restriction applies |
| PanSTARRS1 | acknowledgement; no explicit commercial term | ✓ | probably ✓ `[ask MAST]` |
| SDSS | public with acknowledgement | ✓ | likely ✓ `[unverified]` |
| DESI Legacy | credit "Legacy Surveys / D. Lang (Perimeter Institute)", unaltered | ✓ | probably ✓ `[ask]` |
| 2MASS, WISE/unWISE | IPAC public, acknowledgement | ✓ | generally ✓ `[unverified]` |
| Mellinger | no licence found | ask | **ask in writing** |
| Gaia catalog | free with credit (see conflict note above) | ✓ | ✓ `[verify]` |
| Gaia sky image | CC BY-SA 3.0 IGO | ✓ | ✓ share-alike |
| Hipparcos / Tycho-2 | ESA public, cite | ✓ | ✓ `[unverified text]` |
| UCAC4 | USNO (US gov) | ✓ | ✓ `[unverified]` |
| OpenNGC | CC BY-SA 4.0 | ✓ | ✓ (keep as separate data file) |
| Stellarium data | mixed (some NC/ND cultures) | per file | avoid NC/ND |
| IAU boundaries | public | ✓ | ✓ |
| Wikipedia / Wikimedia | CC BY-SA / per file | ✓ attr. | ✓ attr. + SA, per image |
| NASA Hubble/JWST releases | generally public domain, credit, no logos | ✓ | ✓ |
| ESA/Hubble, ESA/Webb | **CC BY 4.0** | ✓ | ✓ credit |
| AstroBin images | author copyright | link out | consent only |
| Aladin Lite code | GPL-3 | if app GPL | open-source app or ask CDS |
| Stellarium Web Engine | AGPL-3 + CLA | if app AGPL | commercial licence `[unverified]` |
| WWT engine | MIT | ✓ | ✓ |

**Rule:** free/OSS → DSS2 colour fine with credit. Sold/bundled → default to
PanSTARRS / Legacy / 2MASS / Gaia, DSS only after STScI permission; per-layer
credits panel (HiPS `properties` → `obs_copyright`).

## 5. Design for astrostm

**Principle: Sky is the home screen.** Tonight, logs, framing and mount are
sheets/layers over the map, just as Google Maps puts search, directions and place
pages over its map. (This updates the IA in [app-concept.md](app-concept.md).)

| Feature | MVP | v1 | Later |
|---|---|---|---|
| Fluid chart: Hipparcos + Tycho-2 to mag 11, OpenNGC + Messier/Caldwell, lines, boundaries, grids, ecliptic | ✓ | Gaia 12–15 packs | WDS/GCVS layers |
| Survey layer (HiPS), crossfade with chart by zoom | ✓ online + order-3 Allsky offline | region packs order 6–7 | Legacy DR10, 2MASS, H-alpha |
| Live reticle from encoders + accuracy circle | ✓ | | |
| Tap → card → **GoTo**; long-press sky → "GoTo here"; Sync on star | ✓ | | |
| Search PL + EN, IDs, coords, fuzzy | ✓ | | voice |
| Time slider + horizon (drawn or mount-swept) + twilight shading | ✓ | field-rotation overlay | |
| Moon, planets, **Sun-avoidance cone** | ✓ | comets/asteroids | |
| Night-red mode, deep links | ✓ | | |
| Tonight targets as pins + "nearby" list | basic | ranked by alt, Moon, sky, scope | |
| **Star-hop Directions** (finder + eyepiece, live via encoders) | | **✓ flagship** | asterism-aware text |
| Eyepiece "Street View" | FOV circles | realistic render | |
| Camera framing, rotation, mosaic | rectangle | mosaic → mount queue | |
| Alt-az field-rotation sweep + max sub suggestion | | ✓ | |
| Satellites + "will cross frame" alerts | | ✓ | |
| Limiting-mag rendering from site (Earth map) | | ✓ | |
| Log pins ("seen", photos) | | ✓ | community notes |
| Offline sky packs | Allsky | ✓ | |

**Integration**
- GoTo: planned slew arc drawn on the map + ETA + Sun/horizon/limit checks;
  150P az/alt + cable-wrap limits; CEM25P meridian line + flip countdown.
- Framing @ 750 mm: ASI533 ~0.86° sq; APS-C ~1.80°×1.19°; full frame
  ~2.75°×1.83°; 1.03″/px @ 3.76 µm. Mosaic grid → GoTo queue.
- **Field-rotation sweep** (150P): ω = 15.04″/s·cosφ·cosA/cosh ≈ 9.3°/h·cosA/cosh
  at 52°N; draw the fan of rotated frames, shade lost corners, suggest
  t_max ≈ 2·pixel / (ω·r_corner); best near az 90°/270°, worst near zenith.
- Tonight → pins coloured by quality-now; "Directions" starts the star-hop.
- Logs → pins + card section ("Seen 3×, last 2026-10-12, 10 mm, averted vision").

**Modes:** *Visual* (horizon-up, gnomonic, eyepiece circles, star-hop, limiting
mag from aperture + sky, red by default after sunset) vs *Imaging* (north-up or
rotation-aware, surveys on, camera rectangle, mosaic, flip info, satellite
crossings, Moon separation).

### Stack options
| Option | Pros | Cons | Licence |
|---|---|---|---|
| A. Aladin Lite in WebView + native UI/bridge | stunning HiPS map in weeks (HelloUniverse proves it) | latency, GPL, planetarium bits to build in JS, offline via custom scheme | **app must be GPL-3** or CDS deal |
| B. WWT in WebView | MIT, HiPS | heavier, less active | clean |
| C. Stellarium Web Engine | full planetarium | AGPL, big C | AGPL |
| D. Fully native | best perf/offline, owned | most effort | clean |
| **E. Hybrid (recommended)** | native chart/stars/DSO/reticle/framing/star-hop in Flutter + Rust/C++ core (ERFA BSD-3, cdshealpix-rust `[licence verify]`), **own minimal HiPS loader** (fetching tiles is just data access) | two render paths to keep consistent | clean |

If the whole app is GPL-3 anyway, A is a legit v0 shortcut (~4 weeks), then migrate.

### Effort `[approx]`, one experienced dev
| Work package | Weeks |
|---|---|
| Astrometry core (time, precession/nutation, alt-az, refraction, planets) | 2–3 |
| Catalog pipeline (Hip/Tycho/Gaia → HEALPix binary; OpenNGC; PL names) | 2 |
| Chart renderer (projections, stars, DSO, lines, label declutter, 60 fps) | 3–4 |
| HiPS loader, cache, crossfade, Allsky offline | 2 |
| Mount integration (reticle, GoTo, sync, safety) | 1–2 |
| Search, cards, deep links, red mode | 1–2 |
| **MVP** | **~11–15** |
| v1: star-hop + eyepiece view (3–4), framing/mosaic/rotation (3), packs (2), satellites (1–2), Tonight/log (2) | +11–13 |

### Risks
1. DSS licensing for bundled distribution → per-layer flags, PanSTARRS/Gaia
   defaults, write to STScI.
2. GPL/AGPL contamination → native renderer.
3. Flutter canvas perf on low-end Android → **week-1 stress test: 50k stars +
   64 tiles @ 60 fps**.
4. Label clutter at night → priority declutter.
5. Encoder accuracy vs reticle truth → show uncertainty, sync often.
6. Star-hop quality vs human pattern recognition → asterism nodes, field test at 52°N.
7. Catalog size vs store limits → base app mag 10 (~5 MB) + on-demand packs.

## 6. Earth map (secondary)
Linked from Sky as **"Site"**: light-pollution atlas (site SQM feeds the sky's
limiting magnitude), DEM horizon before arrival (refine with a mount sweep on
site), weather/Moon per site, saved sites pushed to the mount. Polish dark sites:
Bieszczady, Izera Dark Sky Park, Polesie. Details: [maps-and-sky.md](maps-and-sky.md).

## Sources
Aladin Lite https://github.com/cds-astro/aladin-lite · SWE
https://github.com/Stellarium/stellarium-web-engine · WWT
https://github.com/WorldWideTelescope/wwt-webgl-engine · HiPS
https://pdf.arxiv.org/pdf/1708.09704 · DSS terms
https://stdatu.stsci.edu/data_use.html, https://gsss.stsci.edu/Acknowledgements/DataCopyrights.htm ·
CDS DSS colour https://alasky.cds.unistra.fr/DSS/DSSColor/properties · Legacy
https://a.legacysurvey.org/acknowledgment · Gaia
https://www.cosmos.esa.int/web/gaia-users/license · ESA/Hubble
https://esahubble.org/copyright/ · OpenNGC https://github.com/mattiaverga/OpenNGC ·
sky cultures https://github.com/Stellarium/stellarium-skycultures · Google Sky end
https://support.google.com/maps/answer/91511 · SkySafari 8
https://skysafariastronomy.com/products/skysafari-8-pro · Stellarium Mobile Plus
https://www.stellarium-labs.com/stellarium-mobile-plus · ASIAIR atlas
https://astrobackyard.com/asiair-sky-atlas/ · star-hop:
https://bugs.kde.org/show_bug.cgi?id=490159,
https://britastro.org/computing/applets_hopper.html,
https://glama.ai/mcp/servers/@Rkm1999/CelestialMCP/tools/getStarHoppingPath ·
HelloUniverse https://apps.apple.com/az/app/hellouniverse/id1527661158
