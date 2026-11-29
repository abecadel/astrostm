# astrostm

STM32-based WiFi/Bluetooth controller that makes telescope mounts phone-driven
and smart: GoTo, tracking, guiding, alignment/calibration helpers, and later
plate solving, autofocus and live stacking.

Targets: **Sky-Watcher Star Discovery 150P** (old non-WiFi, MC006) and
**iOptron CEM25P**.

> Status: **research phase → plan proposed** ([plan](docs/00-overview/plan.md)). Architecture fixed by
> [ADR 0001](docs/90-decisions/0001-platform-constraints.md): STM32 box + smartphone compute + static hosting.

## Knowledge base (`docs/`)

| Section | Docs |
|---|---|
| **00 Overview** | **[Plan](docs/00-overview/plan.md)** · [Vision](docs/00-overview/vision.md) · [Feature catalog](docs/00-overview/feature-catalog.md) · [Open questions](docs/00-overview/open-questions.md) |
| **10 Hardware** | [Target mounts](docs/10-hardware/target-mounts.md) · [Connection guide (pinouts, wiring, safety)](docs/10-hardware/connection-guide.md) · [Bill of materials](docs/10-hardware/bom.md) · **[What to buy on Allegro](docs/10-hardware/shopping-allegro.md)** |
| **20 Protocols** | [Sky-Watcher motor & SynScan](docs/20-protocols/skywatcher.md) · [iOptron v2.5](docs/20-protocols/ioptron.md) · [Client protocols (LX200, Alpaca, ST-4, Moonlite, PHD2)](docs/20-protocols/client-protocols.md) · [Mount families & support tiers](docs/20-protocols/mount-families.md) |
| **30 Landscape** | [Commercial & DIY products](docs/30-landscape/products.md) · [Open-source software & licenses](docs/30-landscape/open-source-software.md) |
| **40 Features** | [Calibration & alignment](docs/40-features/calibration-and-alignment.md) · [Smart-telescope (Seestar-like) concept](docs/40-features/smart-telescope-concept.md) · [Phone-camera calibration](docs/40-features/phone-camera-calibration.md) |
| **50 Architecture** | **[STM32 + phone + static hosting](docs/50-architecture/static-phone-architecture.md)** · [Embedded options](docs/50-architecture/embedded-options.md) · [Phone app tech (PWA vs native)](docs/50-architecture/phone-app-tech.md) |
| **60 Companion app** | [Requirements](docs/60-companion-app/requirements.md) · **[Sky map — "Google Maps of the sky"](docs/60-companion-app/sky-map.md)** · [App concept & MVP](docs/60-companion-app/app-concept.md) · [Guided observing & seasonal events](docs/60-companion-app/observing-and-events.md) · [Earth map: dark sites & data](docs/60-companion-app/maps-and-sky.md) · [MCP / AI assistants](docs/60-companion-app/mcp-integration.md) |
| **90 Decisions** | [ADR log](docs/90-decisions/README.md) · [0001 platform constraints](docs/90-decisions/0001-platform-constraints.md) · [0002 project choices](docs/90-decisions/0002-project-choices.md) · [0003 testing policy](docs/90-decisions/0003-testing-policy.md) |

## Code (early)

| Path | What |
|---|---|
| `app/` | PWA (Vite + TypeScript) for GitHub Pages: **camera diagnostics** and **link test** bench tools |
| `packages/protocol/` | shared link framing: COBS + CRC-16, frame codec, BLE UUIDs (tested) |
| `firmware/esp32c3/link-test/` | throwaway ESP32-C3 echo firmware + iOS relay page for the link test |
| `firmware/stm32/` | box firmware (M1, not started) |
| `e2e/` | Playwright end-to-end tests, helper echo/relay servers, device mocks |

```bash
npm install
npm test          # unit tests
npm run coverage  # unit tests with the 100 % coverage gate
npm run e2e       # Playwright end-to-end (desktop + mobile) with e2e coverage gate
npm run verify    # everything CI runs (clean install, gates, e2e, firmware) — run before pushing to main
npm run dev       # http://localhost:5173/astrostm/
npm run build     # app/dist (deployed by .github/workflows/pages.yml from main)
```

Testing policy ([ADR 0003](docs/90-decisions/0003-testing-policy.md)): **100 % unit coverage gate + required e2e tests with their own coverage gate** (currently ~97 % lines), enforced in CI.

Licence: [MIT](LICENSE).

## Conventions
- `[unverified]` / `[verify]` / `[estimate]` mark claims that need checking.
- Research dates are noted at the top of each doc.
- ⚠ Never wire to a mount port before following the
  [verification procedure](docs/10-hardware/connection-guide.md#verification-procedure-do-this-first).
