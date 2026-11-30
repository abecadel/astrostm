# 0002 — License, firmware stack, targets, hosting

- Status: accepted (answered by user)
- Date: 2026-11-29

## Decision
| Topic | Choice | Consequence |
|---|---|---|
| License | **MIT** | Reuse only permissive code (Astronomy Engine, ERFA, PHD2 algorithms, tetra3/cedar-solve, OAT firmware). GPL projects (OnStepX, INDI drivers, Aladin Lite, KStars) are **reference / interop only** — never copy code. Sky map uses our own renderer + HiPS loader. |
| Firmware | ~~C + STM32Cube HAL + FreeRTOS + TinyUSB (STM32); ESP-IDF for ESP32-C3~~ → **superseded by [0004](0004-single-chip-esp32-s3.md): one ESP32-S3, C + ESP-IDF (FreeRTOS, TinyUSB)** | TinyUSB gives CDC + WebUSB composite. |
| Phones | **Android, iPhone, tablet, laptop at the scope** | Android-first web; iOS needs relay → Capacitor wrapper; desktop Chrome for laptop + MCP bridge. |
| Hosting | **`abecadel.github.io/astrostm`** for now | Move to a custom domain **before** real users (storage, BLE/LNA permissions are per-origin). |
| Commercial | **Hobby / free OSS only** | DSS2 imagery, Open-Meteo free tier, Falchi atlas (with attribution, NC) are acceptable. Re-evaluate if this changes. |
| 3D printing | none at home; **order prints** | Cradle/shield designs must be print-service friendly (PETG/ASA, no supports where possible). |
| Bench hardware | none yet | Order the [M0 kit](../00-overview/plan.md#5-what-to-buy-first-m0-kit--6090). |
| First step | **Repo scaffold + test pages** | Camera-diagnostics and link-test pages, CI, Pages deploy. |
