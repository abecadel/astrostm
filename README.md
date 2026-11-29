# astrostm

STM32-based WiFi/Bluetooth controller that makes telescope mounts phone-driven
and smart: GoTo, tracking, guiding, alignment/calibration helpers, and later
plate solving, autofocus and live stacking.

Targets: **Sky-Watcher Star Discovery 150P** (old non-WiFi, MC006) and
**iOptron CEM25P**.

> Status: **research phase** — markdown knowledge base only, no code yet.

## Knowledge base (`docs/`)

| Section | Docs |
|---|---|
| **00 Overview** | [Vision](docs/00-overview/vision.md) · [Feature catalog](docs/00-overview/feature-catalog.md) · [Open questions](docs/00-overview/open-questions.md) |
| **10 Hardware** | [Target mounts](docs/10-hardware/target-mounts.md) · [Connection guide (pinouts, wiring, safety)](docs/10-hardware/connection-guide.md) · [Bill of materials](docs/10-hardware/bom.md) |
| **20 Protocols** | [Sky-Watcher motor & SynScan](docs/20-protocols/skywatcher.md) · [iOptron v2.5](docs/20-protocols/ioptron.md) · [Client protocols (LX200, Alpaca, ST-4, Moonlite, PHD2)](docs/20-protocols/client-protocols.md) |
| **30 Landscape** | [Commercial & DIY products](docs/30-landscape/products.md) · [Open-source software & licenses](docs/30-landscape/open-source-software.md) |
| **40 Features** | [Calibration & alignment](docs/40-features/calibration-and-alignment.md) · [Smart-telescope (Seestar-like) concept](docs/40-features/smart-telescope-concept.md) |
| **50 Architecture** | [Embedded options](docs/50-architecture/embedded-options.md) · [Phone app tech (PWA vs native)](docs/50-architecture/phone-app-tech.md) |
| **60 Companion app** | [Requirements](docs/60-companion-app/requirements.md) · **[Sky map — "Google Maps of the sky"](docs/60-companion-app/sky-map.md)** · [App concept & MVP](docs/60-companion-app/app-concept.md) · [Guided observing & seasonal events](docs/60-companion-app/observing-and-events.md) · [Earth map: dark sites & data](docs/60-companion-app/maps-and-sky.md) · [MCP / AI assistants](docs/60-companion-app/mcp-integration.md) |
| **90 Decisions** | [ADR log](docs/90-decisions/README.md) |

## Conventions
- `[unverified]` / `[verify]` / `[estimate]` mark claims that need checking.
- Research dates are noted at the top of each doc.
- ⚠ Never wire to a mount port before following the
  [verification procedure](docs/10-hardware/connection-guide.md#verification-procedure-do-this-first).
