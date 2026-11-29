# Target mounts

> Research date 2026-11. Protocol details in [../20-protocols/](../20-protocols/),
> wiring in [connection-guide.md](connection-guide.md).

## Sky-Watcher Star Discovery 150P AZ GoTo (old, non-WiFi) — user owns this

| Item | Finding | Confidence |
|---|---|---|
| Optics | 150 mm f/5 parabolic Newtonian, FL 750 mm | high |
| Mount | Star Discovery alt-az GoTo, **FreedomFind** dual (aux) encoders | high |
| Bundles | *SD-Track* (simple HC) or *SD-GoTo* (**SynScan V4** HC; older stock may have V3) | high |
| Motor board | **MC006**, latest firmware **v2.18** ("Star Discovery Non-WiFi model, MC006") | high |
| Newer models (not ours) | P150i WiFi: MC014 (3.26–3.40), MC029 (3.54, since 2025) | high |
| Mount HC port | **RJ-12 6P6C**; HC cable is RJ-45 (HC end) ↔ RJ-12 (mount end) | high |
| Bus | **single-wire half-duplex TTL** 9600 8N1 (+ DROP line on some boards) | high (doc), level unverified |
| Power | 12 V DC tip +, ~1 A, or 8×AA in the arm; 12 V also on HC port | high (jack size verify) |
| ST-4 | **none** | high |
| WiFi | none (SynScan WiFi dongle can be added) | high |
| Purchase | Delta Optical (order details not yet retrieved) | — |

Manual: https://en.lacerta-optics.com/information/pdf/SWN1507Disc_Manual.pdf

Implications: alt-az → no polar alignment, field rotation, zenith keyhole;
Newtonian → collimation; visual-oriented focuser (prime-focus camera reach
**unverified** — see [smart-telescope concept](../40-features/smart-telescope-concept.md)).

## iOptron CEM25P

| Item | Finding |
|---|---|
| Type | center-balanced equatorial, steppers, Go2Nova **8408** HC |
| Protocol | **RS-232 Command Language 2014 v2.5**, **9600** 8N1 (not v3.x) |
| Control link | **RJ-9 (4P4C) RS-232 port on the 8408 HC** — none on mount body |
| Mount ports | DC 12 V (5.5×2.1, center +, 9–15 V, 1.5 A supply; draws 0.35 A track / 0.6 A goto), HBX (6P4C, HC only), iOptron Port (6P6C, accessories), Reticle, **ST-4 guide port on RA unit** |
| WiFi option | StarFi #8434: 10.10.100.254 TCP 8899 |
| PEC | HC menu only (no serial PEC in v2.5) |
| Park | no native serial park; use zero position `:MH#` |
| INDI driver | `indi_ieq_telescope` |

Manuals: https://www.manualslib.com/manual/1321075/Ioptron-Cem25.html ,
https://manualedistruzioni.it/ioptron/rack-and-stand/cem25p/user-manual/1dl9a
