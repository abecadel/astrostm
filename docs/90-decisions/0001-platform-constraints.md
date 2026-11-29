# 0001 — Platform constraints: STM32 + smartphone + static hosting

- Status: accepted (stated by user)
- Date: 2026-11-29

## Context
Earlier research explored ESP32 co-processors, Raspberry Pi companions and
cloud backends (see [embedded options](../50-architecture/embedded-options.md),
[MCP](../60-companion-app/mcp-integration.md)).

## Decision
1. **Hardware:** STM32 board + connection hardware (level shifting, RS-232,
   optos, a radio module as needed). No Linux companion, no Pi.
2. **Compute:** the **smartphone** does the heavy work (plate solving, sky map,
   planning, image analysis) using its CPU/GPU and camera.
3. **Hosting:** **static web hosting only** (e.g. GitHub Pages). No backend.
4. **Mount support goal:** non-GoTo telescopes (push-to), GoTo alt-az, GoTo EQ,
   and the new harmonic (strain-wave) mounts. **First target remains the
   Sky-Watcher Star Discovery 150P (old, non-WiFi).**

## Consequences
- Phone ↔ box link must work from an HTTPS static page (BLE / USB / WiFi
  constraints — being researched).
- Cloud MCP / server-side aggregation options are out; MCP must be local or
  in-browser (being researched).
- Plate solving must run on the phone (WASM / native).
- Supersedes the Pi/backend-centric options in earlier docs.
