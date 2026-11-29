# Companion app — user requirements (captured)

> Raw requirements as stated by the user, 2026-11-29. Research results go in
> sibling docs in this folder.

1. A companion app that is **"Google Maps for astrophotography"**.
   **Clarified:** this means a **sky map — "Google Maps of the sky"** (fluid
   pan/zoom, layers, search, place pages, directions = star-hopping, "you are
   here" = telescope pointing). An Earth map (dark sites, horizon, light
   pollution) is secondary → [maps-and-sky.md](maps-and-sky.md).
   Sky-map research & design: **[sky-map.md](sky-map.md)**.
2. **Not only astrophotography** — equally for **visual observing through the
   telescope** (eyepiece).
3. Includes **seasonal things** (meteor showers, eclipses, oppositions, comets,
   Milky Way season, etc. — research what others do).
4. **It asks where I am and helps me observe.** Location-first, guided
   experience:

```
open app
  → where are you? (GPS or pick on map / saved site)
  → tonight's conditions (clouds, moon, darkness window, seeing)
  → recommended targets for MY gear (Discovery 150 / CEM25P, eyepieces, camera)
  → tap a target
      → connected to astrostm: GoTo + center
      → not connected: push-to / star-hop guide / AR finder
  → what you'll see + tips (eyepiece, averted vision) or capture settings
  → log the observation
```

5. Integrates with the astrostm mount controller (location/time sync, send
   targets/plans).
6. **MCP support** so it works with ChatGPT, Claude and other assistants
   → [mcp-integration.md](mcp-integration.md).

Open: platform (PWA vs native), offline needs, single app vs separate apps for
mount control and planning — see [open questions](../00-overview/open-questions.md).
