# iOptron CEM25P protocol

> Research date 2026-11. **Key finding: CEM25P uses "RS-232 Command Language
> 2014 v2.5" at 9600 baud — NOT v3.x.** INDI driver = `indi_ieq_telescope`,
> not `indi_ioptronv3`.

Docs:
- v2.5 (applies to CEM25/P FW 20170106+, CEM25-EC 20170518+) —
  https://www.ioptron.com/v/ASCOM/RS-232_Command_Language2014_V2.5.pdf
- v3.10 (CEM26/GEM28/CEM40+ only, for contrast) —
  https://www.ioptron.com/v/ASCOM/RS-232_Command_Language2014V310.pdf
- StarFi manual — https://astronomics.com/cdn/shop/files/8434_StarFi_Manual.pdf

## Connection points

| Port | Where | Use for us |
|---|---|---|
| **RJ9 (4P4C) serial, RS-232 levels** | **Go2Nova 8408 hand controller** | **Main control link** (MAX3232). Cable #8412: DB9 2/3/5 → RJ9 4/3/1 `[verify]` |
| **ST-4 guide port** | RA unit | guide pulses (optos) |
| HBX (6P4C) | mount ↔ hand controller | undocumented bus — **don't emulate HC** |
| "iOptron port" | mount | accessories; **not for guiding** |
| DC 12 V 2.1×5.5 mm center + | mount | power |
| StarFi (#8434) | WiFi bridge | AP 10.10.100.254, **TCP 8899**, transparent |

No RS-232 or USB directly on the mount body — the 8408 must stay in the loop.

## Framing
ASCII, case-sensitive, `:`…`#`. Replies `1`/`0` (often no `#`) or data + `#`.
9600 8N1, no flow control. Init: `:MountInfo#` → `0025` (CEM25/P), `0026`
(CEM25-EC). Units: Dec/Alt/Az in 0.01″; **RA in milliseconds of time** (v2.5).

## Command table (v2.5)

| Command | Reply | Meaning |
|---|---|---|
| `:MountInfo#` | `0025` | model |
| `:FW1#` / `:FW2#` | `YYMMDDYYMMDD#` | firmware (main+HC / RA+Dec) |
| `:GLS#` | `sSSSSSSSSSSSSnnnnnn#` | long, lat+90°, then status: GPS (0/1/2), **system** (0 stopped, 1 track no PEC, 2 slewing, 3 guiding, 4 meridian flipping, 5 track+PEC, 6 parked, 7 at zero), rate (0 sid,1 lunar,2 solar,3 King,4 custom), button speed, time source, hemisphere |
| `:GLT#` | `sMMMnYYMMDDHHMMSS#` | TZ min, DST, local date/time |
| `:GEC#` | `sTTTTTTTTXXXXXXXX#` | Dec (0.01″) + RA (ms) |
| `:GAC#` | | Alt + Az (0.01″) |
| `:GAL#` / `:SALsnn#` | | altitude limit |
| `:GSR#` / `:MSRn#` | | max slew speed 7/8/9 (max 1440×) |
| `:AG#` / `:RGnnnn#` | | RA/Dec guide rate ×0.nn sidereal |
| `:GMT#` / `:SMTnnn#` | | meridian: 0 stop / 1 flip + degrees past |
| `:RT0#`…`:RT4#` | `1` | sidereal/lunar/solar/King/custom |
| `:RRnnnnn#` | `1` | custom rate n.nnnn× (0.5–1.5) |
| `:SRn#` | `1` | button speed 1–9 (1×…max) |
| `:SGsMMM# :SDS0/1# :SCYYMMDD# :SLHHMMSS#` | `1` | TZ, DST, date, time |
| `:SgsSSSSSS# :StsSSSSSS# :SHE0/1#` | `1` | long, lat (″), hemisphere |
| `:SrXXXXXXXX#` / `:SdsTTTTTTTT#` | `1` | target RA (ms) / Dec (0.01″) |
| `:SasTTTTTTTT#` / `:SzTTTTTTTTT#` | `1` | target Alt / Az |
| `:MS#` | `1` / `0` (below limit) | slew; tracking auto-starts |
| `:CM#` | `1` | sync |
| `:Q#` | `1` | stop slew |
| `:ST0#` / `:ST1#` | `1` | tracking off/on |
| `:mn# :ms# :me# :mw#` / `:q# :qR# :qD#` | | arrow-key move / stop |
| `:MnXXXXX#` `:MsXXXXX#` `:MeXXXXX#` `:MwXXXXX#` | none | **pulse guide** 0–99999 ms at `:RG` rate |
| `:MH#` | `1` | slew to zero (home) |
| `:SZP#` | `1` | set current as zero |

**Not on CEM25P** (v2.5 lists for other models / v3 only): `:MP1/MP0` park,
`:MSH` auto home search, `:GEP` pier side, `:SPR/:SPP` PEC, `:MS1/:MS2`,
`:GUT`, `:SUT`, `:Z*`, `:ZZZ` special mode.

## Behaviour & gotchas
- **Park:** no native serial park → use `:MH#` or host-side park (store Alt/Az,
  slew via `:Sa`/`:Sz` + `:MS#`, then `:ST0#`).
- **Home/zero:** set mechanically by user (`:SZP#`); no home sensors.
- **PEC:** record/playback only from HC menu; GLS status 5 shows PEC tracking.
  No serial PEC commands → our own PPEC in guider, or instruct user via HC.
- **Meridian flip:** configure `:SMT`; status 4 = flipping; **pier side not
  reported** → track it ourselves.
- **Guiding:** ST-4 or serial `:Mn/s/e/w` + `:RG`. Serial is simpler (no extra
  cable, no optos).
- **Single serial master** — iOptron Commander/ASCOM on a PC would conflict.
- RS-232 levels → MAX3232.

## INDI / ASCOM references
- **`indi_ieq_telescope`** (`ieqpro.cpp`, `ieqdriverbase.cpp`) — v2.5, 9600,
  TCP (StarFi); park, sync, goto, home, track modes, guide rate, pulse guiding.
  **Behavioural reference for us.**
- `indi_ioptronv3` — v3 mounts only.
- iOptron Commander + ASCOM — Windows.

## To verify on hardware
RJ9 pinout on 8408 · ST-4 pin order (CEM25P manual figure) · `:MountInfo#` and
`:FW1#` replies · whether StarFi plugs into 8408 serial port.
