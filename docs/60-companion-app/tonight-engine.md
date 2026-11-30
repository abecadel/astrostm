# "What's worth watching tonight": engine design

> Research date 2026-11-29. `[unverified]` = not confirmed. CORS verified live for
> hips2fits, Open-Meteo, CelesTrak, api.met.no (all `*`).

## Decisions
- **Compute live in the browser, per user.** Location, horizon, equipment, sky quality and the
  "seen" log all matter, and 12k objects × ~97 time samples ≈ 1.2 M cos() ≈ 10–40 ms
  `[benchmark]`. Works offline.
- **GitHub Actions cron only for shared volatile data:** TLEs (every 6 h, respects
  CelesTrak's limits), comets (daily), yearly events JSON. No lat/lon grid precompute.
- **Score = product of named 0–1 factors**, so each factor becomes a "why" sentence:
  window × sky contrast × Moon × cloud × equipment fit × (1 + fame + last-chance).
- **Separate visual and imaging profiles** over the same per-object time series; beginner
  vs experienced mode.
- Engine lives in a pure package (`packages/planner`), so the same code runs in the app,
  a Node MCP server and WebMCP tools.

## Prior art (what to borrow)
| Product | Ranking | Borrow |
|---|---|---|
| Telescopius | user filters: ≥ X° for ≥ N h in window, type, mag, size, Moon distance; "Imaging Time" sort; framing simulator | hours-above-X filter, altitude sparkline, framing overlay |
| SkySafari Tonight's Best | curated list, gate ≥ 6° in dark window, **sorted by transit** | transit-order secondary sort |
| Sky Tonight | "stargazing index" (Moon, light pollution, cloud, visibility time) | single go/no-go index |
| SkyTools 4 | physical contrast models, **optimum time**, difficulty; Nightbar | per-object best time + quality line |
| Deep-Sky Planner 9 | visibility in **words** (Easy / Moderate / Difficult / Too dim / Too low) | words, not numbers |
| Seestar / DWARF | "What to shoot tonight" (criteria unpublished) | one-tap GoTo |
| Clear Outside | hourly low/mid/high cloud grid | the cloud strip UX |
| astro-recommender (OSS, MIT) | framing × Σ(weather × extinction × skyweight)/window; `skyweight = min(1, √((S+Bref)/(S+B)))` | the sky-contrast weight |
| AstroBin | popularity, but **API closed to new keys** | use curated fame tiers / Wikipedia pageviews instead |

## Scoring model
**Night grid** (per night per site): local noon → next noon in 10-min steps; per sample: LST,
Sun altitude, Moon alt/az/illumination/phase angle, cloud fraction, darkness weight `d(t)`
(1 below −18°, ramp to 0 at −12° for faint DSOs; bright objects OK below −9°).
- **No astronomical darkness at 52°N ≈ 21 May – 23 July** (Sun's lowest altitude
  −(90 − φ − δ☉) > −18°); nautical always reached (−14.6° at solstice) → banner + switch to
  nautical weighting.

**Altitude (vectorised):** `sin h = sinφ sinδ + cosφ cosδ cos(LST − α)`; prefilter
`h_max = 90 − |φ − δ| ≥ h_min` (20° visual / 30° imaging); horizon mask lookup by azimuth only
for samples above h_min.

**Sky brightness at target:** zenith B₀ from SQM or Bortle (1 → 21.9, 4 → 20.8, 5 → 20.3,
6 → 19.5, 7 → 18.9, 8–9 → 18.0 mag/arcsec² `[approx]`) + **Krisciunas–Schaefer 1991** moonlight:
```
I* = 10^(−0.4(3.84 + 0.026|α| + 4e−9 α⁴))
f(ρ) = 10^5.36 (1.06 + cos²ρ) + 10^(6.15 − ρ/40)
X(Z) = (1 − 0.96 sin²Z)^−½
B_moon = f(ρ) I* 10^(−0.4 k X(Z_moon)) (1 − 10^(−0.4 k X(Z_obj)))   (0 if Moon down), k ≈ 0.2
B_nL = 34.08 exp(20.7233 − 0.92104 mag)
```

**Visibility:** `μ_obj` from OpenNGC SurfBr or `m + 2.5 log10(π/4 · a·b · 3600)`;
`w_sky = min(1, √((S + Bref)/(S + B)))`; aperture gate `TLM ≈ 2.7 + 5 log10(D_mm) + (NELM − 6)`
≈ 13.6 for 150 mm → words Easy / Moderate / Difficult / Too faint.

**Equipment fit:** visual: best eyepiece by size/TFOV (25 mm → 30×, 1.73°; 10 mm → 75×,
0.69°); small objects favour magnification. Imaging at 750 mm: full credit at 25–80 % of the
short side; above 100 % ×0.3 + "mosaic". Alt-az: field-rotation cap and zenith warning.

**Weather:** Open-Meteo `cloud_cover_low/mid/high` (ICON-D2/EU over PL),
`c = min(1, max(low, mid) + 0.5 high)`; rain > 0.1 mm/h → 0; dew spread < 2 °C → note. Seeing
proxy from 250 hPa wind or 7Timer `[CORS unverified]`. **Avoid api.met.no from the browser**
(its ToS wants an identifying User-Agent and suggests a proxy).

**Combine:**
```
q(o,t) = [h > h_min]·[h > mask(az)]·d(t)·w_sky·w_cloud·ext
Q = Σ q·Δt / T_ref (4 h visual, 6 h imaging, ≤ 1); peak → best time; window = run with q > 0.6·peak
V = (1 − e^(−3Q))·g_ap·fit_vis·(1 + 0.35 fame + 0.25 lastChance)·typeW_vis
I = Q·fit_img·(1 + 0.30 fame + 0.30 lastChance)·typeW_img·(narrowband & emission ? moonRelief : 1)
fame: Messier 1.0, Caldwell 0.8, Herschel 400 0.5, +0.2 named
lastChance: compare Q now vs +30 days (top 300 only)
diversity re-rank: ≤ 3 per type, ≤ 2 per constellation in the top 8
```
**Explanations:** strongest 2–3 positive tokens + main negative, e.g.
"**M42** — excellent 21:40–02:10 (peak 00:15, 32°), Moon below horizon until 03:10, Easy;
25 mm → 30×".

## Data
| Dataset | Licence | Size | Notes |
|---|---|---|---|
| **OpenNGC** | **CC BY-SA 4.0** | compact JSON 12,100 objects **226 KB gz**; core pack mag ≤ 13: 3,003 objects **60 KB gz** (measured) | separate data pack with its own licence; code stays MIT; only 129 rows have common names |
| Messier / Caldwell / H400 tiers | ID lists (facts) | ~3 KB | `tiers.json` |
| Yale BSC5 | freely used `[verify]` | ~120 KB gz | finder charts, alignment |
| Doubles (WDS subset) | USNO, likely public domain `[verify]` | ~10 KB | sep > 1.5″, Δm < 3 |
| Planets, Moon, eclipses | **astronomy-engine MIT** | ~100 KB min | live |
| ISS | CelesTrak + **satellite.js MIT** | tiny | cron every 6 h → Pages |
| Comets | MPC + COBS `[terms]` | < 5 KB | daily cron |
| Meteor showers | IMO calendar (facts) | ~3 KB/yr | e.g. Geminids peak 14 Dec 2026 ~05:44 UTC, ZHR ~120 |
| Weather | **Open-Meteo** CC BY 4.0, free non-commercial (< 10k/day) | live | cache 1 h |
| Polish names | own table (facts) | ~4 KB | don't import Stellarium GPL `.po` |

## Thumbnails
**CDS hips2fits** DSS2 colour cutouts (`ACAO: *`, ~6 KB at 128 px) fetched at runtime +
Service Worker cache, with the credit "hips2fits (CDS)" + DSS (CC BY-NC-SA). Never commit DSS
images to the MIT repo. Fallback/offline: our own rendered star-chart thumbnail.

## Landing view
```
┌──────────────────────────────────────┐
│ astrostm   📍Kraków ~  ☾ red  ⚙       │
│ TONIGHT  Sat 29 Nov                  │
│ Dark  17:58 ──────────── 05:52  ✔    │
│ Moon  ◑ 64%  sets 01:12              │
│ Sky   ▓▓▓░░░░░░░▓▓  clouds by hour   │
│ Verdict: GOOD 20:00–02:00            │
│ [Visual|Imaging] [Beginner▾] [Type▾] │
│ ┌────┐ M42 Mgławica Oriona     Easy  │
│ │img │ Best 00:15 · 21:40–02:10      │
│ └────┘ Moon down after 01:12; 30×    │
│        [GoTo]  [How to find]         │
│ … more cards · altitude chart · events (Moon, planets, conjunctions, meteors, ISS) │
└──────────────────────────────────────┘
```
Location: last saved site → soft prompt (GPS / city / manual) → Warsaw fallback with an
"approximate" chip; round coordinates to 2 decimals before outbound calls.

## MCP / WebMCP
`tonight_conditions`, `recommend_targets(site, date, equipment, mode, level, k)`,
`upcoming_events`; later `object_visibility`, `goto_target` (WebMCP only, user
confirmation, through `safety.ts`). WebMCP: `document.modelContext.registerTool`
(was `navigator.modelContext`), Chrome origin trial → feature-detect.

## Implementation steps
1. Night grid (+ tests: 21 Jun Warsaw no astro dark, min ≈ −14.6°; dusk/dawn vs astronomy-engine).
2. Moon + KS91 sky brightness (monotonic tests).
3. OpenNGC catalog build script → data pack with CC BY-SA licence.
4. Vectorised altitude/window in a Worker + benchmark.
5. Scoring factors + golden tests (late Nov 52°N: M42, M45, M31, Double Cluster in top 10).
6. EN/PL explanation templates.
7. Open-Meteo adapter (fixtures).
8. Landing view + e2e (phone, red mode, offline).
9. Altitude chart. 10. Events. 11. Thumbnails. 12. Log + modes + diversity. 13. MCP. 14. Tuning vs SkySafari/Telescopius.

## Main uncertainties
Telescopius/Sky Tonight ranking criteria (unpublished) · hips2fits bulk-fetch terms · BSC/WDS
licence wording · real-device performance · Bortle→SQM table and narrowband heuristic ·
WebMCP is an origin trial (API renamed in 2026).
