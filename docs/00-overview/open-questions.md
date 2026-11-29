# Open questions

> Superseded in part by [ADR 0001](../90-decisions/0001-platform-constraints.md)
> (hardware variant, app approach, MCP). Current decision list: [plan §6](plan.md#6-decisions-needed-from-you).

## Decisions for the user
1. **Scope of v1**: which features from the [catalog](feature-catalog.md)?
2. **Smart-telescope ambition**: add a camera + Linux board (Seestar-like) or
   stay a "smart mount" box? See [concept](../40-features/smart-telescope-concept.md).
3. **Hardware variant**: B (STM32H7 + ESP32, recommended), C (Arduino GIGA
   all-in-one), or B + Pi companion? See [BOM](../10-hardware/bom.md).
4. **License**: MIT/Apache-2.0 (write our own, borrow permissive code) vs
   GPL-3 (fork OnStepX, faster). See
   [license strategy](../30-landscape/open-source-software.md#license-strategy).
5. **App**: device-served web UI first, then Capacitor/Flutter native? Or native
   from day one? See [phone app tech](../50-architecture/phone-app-tech.md).
6. **Firmware stack**: STM32Cube + FreeRTOS (C/C++) vs Rust Embassy.
7. MCP: start with cloud planning MCP (Phase 0) or local bridge first?
8. Commercial intent? (Affects Gaia-derived data, Cedar-Detect FSL license.)

## Facts to check on real hardware
1. Discovery HC version (Utility → Show Info): V3 or V4, firmware number.
2. Discovery RJ-12: pinout, **3.3 V vs 5 V** DATA idle, DROP line presence,
   Vin current budget. → [verification procedure](../10-hardware/connection-guide.md#verification-procedure-do-this-first)
3. MC006 `:e1` mount code, CPR (`:a1/:a2`), TMR_Freq (`:b1`), `:g1`,
   `W`/`q` support, `J3` support.
4. Discovery prime-focus reach with a small astro camera.
5. Discovery tracking smoothness at < 1″/px.
6. CEM25P: `:MountInfo#`, `:FW1#`, 8408 RJ-9 pinout, iOptron Port 12 V pin,
   ST-4 pin order (manual Fig. 22).
7. Delta Optical order details (exact model/bundle) — email not reachable from
   the connected mailbox.

## Research gaps
- Sky-Watcher motor command set PDF: read in full and archive.
- tetra3/cedar DB size for a single-FOV mag-6.5 build.
- Safari 2026 behaviour for HTTPS page → LAN HTTP.
- Pi CSI STARVIS modules: long-exposure support.
- Android USB host + astro camera SDKs / UVC long exposure.
- Licenses: AstroEQ, cedar-detect, HYG, Hipparcos/Tycho-2 commercial terms.
