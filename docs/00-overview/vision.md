# Vision

**astrostm** — STM32-based controller box that turns a telescope mount into a
WiFi/Bluetooth-controlled, phone-driven "smart" system.

## Targets
- **Sky-Watcher Star Discovery 150P** (old, non-WiFi, alt-az GoTo Newtonian,
  MC006 board) — owned by the user, primary target.
- **iOptron CEM25P** (equatorial) — second target.

See [target mounts](../10-hardware/target-mounts.md).

## Core idea
- A box sits **in front of the mount's own electronics** (not replacing motor
  drivers like OnStep/AstroEQ). It speaks the mount's native protocol:
  - Discovery: Sky-Watcher motor-controller protocol, directly on the RJ-12 HC port.
  - CEM25P: iOptron v2.5 commands via the 8408 HC's RS-232 port.
- The box does the **astronomy brain** in firmware: time/location, coordinate
  transforms, tracking rates, alignment and pointing model, guiding output,
  focuser control.
- A **phone app** is the UI (device-served web UI first, native wrapper later).
- It also speaks **standard protocols** (LX200, ASCOM Alpaca, SynScan
  emulation), so SkySafari, Stellarium, NINA, KStars and the SynScan app work too.

## Must-haves (stated by user)
- GoTo, tracking, auto-guiding.
- **Help with calibrating the telescope, GoTo and tracking** (alignment
  wizards, pointing model, backlash, polar alignment for EQ, collimation helper).

## Nice-to-haves (stated by user)
- Autofocus, plate solving, "other features".
- **Seestar-like smart telescope** experience with the old Discovery —
  see [smart-telescope concept](../40-features/smart-telescope-concept.md).

## Status
Research phase. Nothing decided — see [open questions](open-questions.md) and
[feature catalog](feature-catalog.md).
