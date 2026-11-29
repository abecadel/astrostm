# Companion app concept: "Where am I, and what should I do tonight?"

> Synthesis of [maps-and-sky.md](maps-and-sky.md) and
> [observing-and-events.md](observing-and-events.md), built on the
> [requirements](requirements.md). Preliminary; nothing is decided.

## Positioning
Every competitor answers one piece: Clear Outside (weather), lightpollutionmap
(darkness), SkySafari/SkyPortal/Sky Tonight (what's up), SkyTools (what's
visible *with my gear*), Telescopius (framing), In-The-Sky/IMO (events).
**Nobody chains location → conditions → gear-aware targets → mount GoTo →
guidance → log.** astrostm owns the mount, so it can close the loop. It serves
visual observers and astrophotographers equally.

## Core flow (the spine)
```
Open app
 └► Where are you? [GPS (approx OK)] [Pick on map] [Saved site ▾]
      → Site profile: SQM/Bortle, horizon, timezone (offline)
 └► Tonight here: darkness window · Moon · hourly cloud L/M/H · seeing (exp.)
      · dew · Go/No-go · "Better sky 45 min away →"
      · tonight's events (ISS pass, conjunction, meteor shower, aurora watch)
 └► My setup: [150P + 25/10 mm visual] / [150P + camera] / [CEM25P + …]
 └► Recommended targets, ranked with a reason
      ("M42 — excellent 21:00–00:30, start 25 mm then 10 mm")
      filters: visual/imaging · type · program · not yet seen
 └► Tap target
      ├ connected → GoTo via astrostm (horizon-masked), later plate-solve centering
      ├ not connected → push-to arrows / star-hop guide / AR pointer
      └ info → what YOU will see (simulated eyepiece), description/audio, tips
 └► Observe → Log (seen?, rating, eyepiece, conditions, notes, sketch/photo)
      → program progress → next target
```

## Information architecture: 5 tabs + persistent header

> **Update (sky-map clarification):** the user's "Google Maps" means the
> **sky**. Proposal: make **Sky the home screen** and render Tonight, framing,
> logs and mount as sheets/layers over it (Google-Maps style). See
> [sky-map.md](sky-map.md#5-design-for-astrostm). Table below = earlier variant.

| Tab | Purpose |
|---|---|
| **Tonight** (home) | the guided flow above; most users rarely leave it |
| **Sky** | atlas: HiPS pan/zoom, Telrad/eyepiece/sensor/mosaic overlays, search, tap → GoTo; doubles as the at-eyepiece screen |
| **Map** | dark-site finder, spots, horizon viewer, "best within N min", offline packs |
| **Calendar** | seasonal & periodic events filtered by Site, season guides, alerts, star parties; each event deep-links to Tonight for that date |
| **Logbook** | logs, program progress, sketches/images, site history |

- **Header:** Site ▾ and Setup ▾ ("150P + 25/10 mm"), one tap to switch
  visual ↔ imaging.
- **Telescope** is a status chip/sheet (connection, alignment, park, limits,
  manual pad) reachable everywhere, not a tab.
- **MCP / AI assistants** (Claude, ChatGPT, …): cloud planning MCP + device
  control via local bridge / relay — see [mcp-integration.md](mcp-integration.md).

## Platform & stack (preliminary)
- **Native shell:** Flutter + `maplibre_gl`, or React Native + MapLibre
  `[verify versions]`. Needed for BLE/WiFi to the ESP32 (no Web Bluetooth on
  iOS), background alerts, GB-scale offline storage, compass/AR.
- **Sky viewer:** WWT engine (MIT) in a WebView, or Aladin Lite if CDS confirms
  GPL compatibility.
- **On-device math:** Astronomy Engine, satellite.js.
- **Small backend:** forecast aggregator (ICON-EU/D2 + ECMWF + MET → Central
  Europe grid), VIIRS → SQM PMTiles pipeline, PostGIS spot/event DB, nightly
  event jobs (comets, TLEs, Kp), push notifications.
- **Likely shared** with the MCP server and the device's cloud relay, if one is
  built.

## MVP v1.0 (~10–14 weeks for one developer `[rough estimate]`)
1. **Location onboarding** → auto Site profile (SQM/Bortle for PL +
   neighbours, DEM horizon, TZ, elevation); multiple private sites; offline
   after first fetch.
2. **Tonight card:** darkness windows (incl. the summer "no astro darkness"
   warning), Moon, hourly cloud L/M/H (ICON-EU + MET), dew, Go/No-go,
   tonight's events (ISS, conjunctions, active shower, Kp).
3. **Equipment profiles:** preset "Star Discovery 150P (750 mm f/5) + 25 mm +
   10 mm", add eyepieces/Barlow/camera; CEM25P preset.
4. **Ranked targets** (~400: Messier, Caldwell, bright NGC, doubles, planets,
   Moon features). Visual class + best eyepiece/time; imaging FOV fit +
   alt-az sub limit. Every entry has a "why".
5. **Tap → act:** GoTo via astrostm (site/time auto-sync, horizon mask), or a
   star-hop guide / AR pointer.
6. **Object card:** our own "what you'll see at N×" text, tips, TTS; simulated
   eyepiece view (v1.1 if needed).
7. **Quick log** + Messier/Caldwell progress + CSV export.
8. **Calendar (basic):** moon phases and dark weeks, major IMO showers with
   local radiant and moon scoring, eclipses with local magnitude, oppositions
   and conjunctions (computed), ISS passes, NLC/aurora notes, opt-in
   notifications.
9. **Red mode** everywhere, screen-awake.
10. **Map (lite):** LP layer + saved sites + "darker sky within N km" +
    navigation deep link.

**Phase 2:** community spot DB (moderated, fuzzed), best-spot heatmap with
drive times, offline region packs, seeing index, full Sky tab (HiPS, mosaics,
rotation sweep), encoder push-to, comets, occultations, Galilean/GRS events,
partial Messier marathon optimizer for 52°N, Herschel 400 / AL programs, sketch
canvas, star-party calendar (PTMA, community), satellite-trail risk.

## Device integration

| Direction | Data | Effect |
|---|---|---|
| App → mount | `setSite(lat,lon,elev)`, `setTime(utc,tz)` | no manual SynScan setup |
| App → mount | `setHorizonMask([az,alt]…)` | GoTo refuses below local horizon/trees |
| App → mount | `goto(ra,dec,epoch)`, `loadPlan([...])`, `tour(next/prev)` | one-tap GoTo; equipment-aware **Sky Tour**, better than SynScan's fixed tour |
| Mount → app | pointing (encoders/steps), alignment state, slew status | push-to arrows, "you are here" in Sky, auto-log of observed object + time |
| Mount → app | imaging session events, future plate-solve results | session log, site ground truth |
| Optional | LX200 / Alpaca on ESP32 | SkySafari / Stellarium / NINA interop |

## Risks (new or elevated)
| Risk | Sev | Mitigation |
|---|---|---|
| Visibility model says "you'll see it" but you can't | Med–High | conservative classes; calibrate from "seen / not seen" logs |
| **Scope creep (5 domains)** | **High** | the Tonight flow is the spine; anything that doesn't plug into it waits for Phase 2 |
| Notification fatigue | Med | Site + weather filtering, weekly caps, per-category opt-in |
| 52°N seasonal UX (no astro-dark summer, low MW core, partial marathon) | Low | explicit latitude-aware messaging, presented as a feature |
| Solar eye safety | Med | mandatory solar-filter screens; firmware Sun-avoidance |
| NC/GPL data & code contamination | Med | per-dataset licence register; WWT (MIT); NC features only in a free tier |
| Spot DB doxxing / gear theft | High | private by default, fuzzing, moderation |

## To verify before building
SkySafari 8 / Telescopius pricing · Heavens-Above, In-The-Sky, IOTA, IMO reuse
terms · exact COBS licence · Open-Meteo paid prices · HiPS commercial terms ·
compute 2027 opposition dates and the 2 Aug 2027 eclipse magnitude from Poland
locally.
