# Feature catalog (candidates)

Everything we *could* build, gathered from research. **We'll decide later
what's in.** Columns: which mount it applies to (D = Discovery, C = CEM25P),
what hardware it needs, and a rough effort estimate (S/M/L/XL).

| # | Feature | Mount | Needs | Effort | Notes / source |
|---|---|---|---|---|---|
| **Mount control** |||||
| 1 | Connect & identify mount (`:e1`, `:MountInfo#`) | D C | box | S | [skywatcher](../20-protocols/skywatcher.md), [ioptron](../20-protocols/ioptron.md) |
| 2 | Manual slew (arrow pad, rates) | D C | box | S | |
| 3 | GoTo by catalog (Messier/NGC/IC/stars/planets) | D C | box | M | OpenNGC, BSC5, Astronomy Engine |
| 4 | Sidereal/lunar/solar tracking | D C | box | M (D: alt-az rate updates every 1–2 s) | |
| 5 | Park / home / limits / zenith keyhole avoidance | D C | box | S–M | CEM25P has no native park |
| 6 | Time & location from phone / GPS | D C | GPS opt. | S | |
| **Calibration & alignment (priority)** |||||
| 7 | 1/2/3-star alignment wizard, "North Level", "Brightest star" | D C | box | M | [calibration](../40-features/calibration-and-alignment.md) |
| 8 | Sync-point pointing model (TPoint-style terms, RMS, residuals) | D C | box | M | |
| 9 | Human-readable diagnostics ("tripod 0.4° low NE", cone error) | D C | box | S | from AN/AW terms |
| 10 | Backlash calibration wizard + final-approach direction | D C | box | M | important on Discovery |
| 11 | Polar alignment: Polaris clock (no camera) | C | box | S | |
| 12 | Polar alignment: HC-style iterate (no camera) | C | box | M | |
| 13 | Polar alignment: 3-point plate-solve from anywhere | C | camera + solver | L | Ekos PAA / NINA TPPA style |
| 14 | Drift alignment helper | C | camera opt. | M | |
| 15 | PEC assistant (HC-menu guidance or own PPEC) | C | guider | M–L | |
| 16 | Collimation assistant (defocused-star donut analysis) | D | camera/phone | L | open niche |
| 17 | Leveling check via IMU | D C | IMU | S | |
| **Plate solving** |||||
| 18 | Solve & sync / solve & re-center after GoTo | D C | camera + solver | L | ASTAP / cedar-solve |
| 19 | Automatic multi-point alignment ("Start" button) | D C | camera + solver | L | Seestar / StarSense style |
| 20 | Phone-camera finder solving (StarSense Explorer style) | D C | phone bracket | L | |
| 21 | Load & slew (frame from a photo) | D C | solver | M | Ekos |
| **Guiding** |||||
| 22 | Pulse-guide target for PHD2/Ekos (ST-4 out, `:Mn…`, Alpaca) | C | box (+optos) | S–M | |
| 23 | Built-in guider (PHD2 algorithms port) | C | guide cam + Linux/N6 | L | BSD-licensed algos |
| 24 | Closed-loop "solve & re-center" instead of guiding | D | camera | M | alt-az alternative |
| **Focus** |||||
| 25 | Motor focuser (TMC2209), Moonlite + Alpaca Focuser | D C | stepper kit | M | |
| 26 | Autofocus V-curve (Linear 1 Pass style) | D C | camera + focuser | L | |
| 27 | Bahtinov mask analyzer | D C | camera/phone | M | |
| **Imaging / smart-scope** |||||
| 28 | Live view | D C | camera | M | |
| 29 | Live stacking with field-rotation compensation | D (C) | camera + Linux/phone | XL | [smart-telescope](../40-features/smart-telescope-concept.md) |
| 30 | Session planner / sequencer (simple, ASIAIR-Plan-like) | D C | | L | |
| 31 | Meridian-flip choreography | C | | M | |
| **Interop** |||||
| 32 | LX200 (+OnStep ext.) over TCP 4030 + SkyFi discovery | D C | WiFi | M | SkySafari, Stellarium |
| 33 | ASCOM Alpaca Telescope + Focuser + discovery | D C | WiFi | M | NINA, SkySafari 7, KStars |
| 34 | SynScan UDP 11880 emulation | D | WiFi | S | SynScan Pro app |
| 35 | mDNS `astrostm.local`, captive-portal setup, BLE provisioning | D C | WiFi/BLE | S–M | |
| **Misc** |||||
| 36 | Dew heater control, power/voltage telemetry | D C | MOSFET, INA219 | S | EAGLE idea |
| 37 | OTA firmware update; Web-Serial flashing | D C | | M | |
| **AI / MCP** |||||
| 38 | Cloud planning MCP (read-only: conditions, targets, events, log) | — | backend | M | [mcp](../60-companion-app/mcp-integration.md) |
| 39 | Local MCP bridge (MCPB for Claude Desktop, Claude Code, LM Studio offline) | D C | laptop/Pi | M | |
| 40 | Cloud relay for remote control from claude.ai / ChatGPT with phone approval | D C | backend + app | L | |
| 41 | Firmware Sun-avoidance + slew limits (needed regardless of AI) | D C | box | S–M | |
