# Sky-Watcher protocols (Star Discovery 150P, old non-WiFi, MC006)

> Research date 2026-11. Both protocols are **officially published** by
> Sky-Watcher. `[unverified]` items must be checked on the real mount.

Official docs (download & keep in `docs/20-protocols/vendor/` once fetched):
- Motor Controller Command Set —
  https://inter-static.skywatcher.com/downloads/skywatcher_motor_controller_command_set.pdf
- SynScan Serial Communication Protocol v3.3 —
  https://inter-static.skywatcher.com/downloads/synscanserialcommunicationprotocol_version33.pdf
- SynScan V4 Hand Control Manual (ports, PC Direct, pinouts) —
  https://cdn.shopify.com/s/files/1/0080/7095/5123/files/Synscan_V4_Hand_Control_Manual_SSHCV4-F-161208V1-EN.pdf
- Firmware: MC006 = "Star Discovery (Non-WiFi model)" v2.18 —
  https://www.skywatcher.com/download/software/motor-controllers-earlier-versions/

## Three ways to reach the motor board

| # | Path | Electrical | Notes |
|---|---|---|---|
| 1 | **Direct: unplug handset, our device → mount RJ-12 "Hand Control" port** | TTL 9600 8N1, **single-wire TX/RX + DROP** (alt-az) | Same protocol as EQDIR cables. Full control. **Preferred end state.** |
| 2 | **Via SynScan handset "PC Direct" mode** (Utility → PC Direct; hold ESC > 1 s to exit) | RS-232 9600 on handset RJ-12 multi-purpose port | Handset repeats motor protocol. ~32 ms latency vs ~16 ms direct. Officially "for firmware updates". **Safest first test.** |
| 3 | Via SynScan handset protocol (normal mode) | RS-232 9600 | NexStar-compatible; handset does alignment, we just command it. Least control. |
| — | SynScan WiFi dongle → UDP 11880 | — | Same `:` protocol, one command per datagram. We may *emulate* this. |

## 1. Motor Controller protocol

### Framing
- 9600 bps 8N1, **5 V or 3.3 V TTL (not RS-232!)**.
- Command: `:` + letter + channel (`1` = RA/Az, `2` = Dec/Alt, `3` = both) + 0–6
  hex chars + `\r`. A second `:` before CR aborts.
- Reply: `=` + 0–6 hex + `\r`, or `!` + error code + `\r`.
  Errors: 0 unknown cmd, 1 length, 2 motor not stopped, 3 invalid char,
  4 not initialized, 5 driver sleeping, 7 PEC training running, 8 no PEC data.
- **Byte-wise little-endian hex**: 24-bit 0x123456 → `"563412"`; 16-bit 0x1234 →
  `"3412"`.
- Positions offset by **0x800000** (= power-on home).

### Alt-az bus wiring ⚠
> "On most Alt/Az mounts, TX and RX lines are connected together, and there is
> another line (Drop) to indicate that the TX/RX bus is busy. The Drop line is
> controlled by the master only." — official doc

- Master pulls DROP low from command start until full response or timeout;
  releases TX right after the last bit.
- Motor controller pulls TX high via 5.1–10 kΩ.
- **STM32:** USART half-duplex single-wire (`USART_CR3.HDSEL`) or open-drain TX
  tied to RX, + GPIO for DROP; discard own echo; level shift / 5 V-tolerant pin.
- MC006 RJ-12 pinout and DROP pin **not publicly documented → measure**.
- Timing: INDI uses 300 ms timeout, 5 retries, flush before write.

### Command table

| Cmd | Meaning | Data / reply | Notes |
|---|---|---|---|
| `F` | init done | ch `3` | send `:F3` on connect |
| `e` | motor board version | 6 hex | last byte = mount code |
| `a` | counts per revolution (CPR) | 24-bit | per axis |
| `b` | timer interrupt freq (TMR_Freq) | 24-bit | |
| `g` | high-speed ratio N | 8-bit | 16/32/64 |
| `s` | PEC period | 24-bit | |
| `D` | 1× tracking period | 24-bit | |
| `j` | position | 24-bit, +0x800000 | |
| `h` / `i` / `k` | goto target / step period / increment | 24-bit | |
| `m` / `c` | brake point / brake steps | 24-bit | |
| `d` | aux encoder / home index position | 24-bit | |
| `f` | status | 3 nibbles | see below |
| `E` | set position | 24-bit | motor stopped |
| `G` | set motion mode | 2 hex digits | motor stopped |
| `S` / `H` | goto target absolute / relative | 24-bit | |
| `M` / `U` | brake point increment / brake steps | 24-bit | |
| `T` | long goto step period | 24-bit | |
| `I` | step period (speed) | 24-bit | not during hi-speed slew |
| `J` | start motion | ch | `J3` may not work on old boards |
| `K` / `L` | decelerate stop / instant stop | ch | |
| `B` | sleep/wake | | |
| `O`, `V`, `P` | snap port, polar LED, ST-4 rate | | **N/A on Star Discovery** |
| `W` / `q` | extended set / inquire (PEC, aux encoders, features) | 24-bit ID | 3.xx-era; **probably `!0` on MC006**; try `:W1000005` (encoders off) |
| `Q` | **bootloader** | | ⚠ never send by accident |
| `C N n A R r` | EEPROM/registers | | avoid |

**`G` mode digits:** digit 1 — B0: 0 goto / 1 tracking; B1: (tracking) 0 slow /
1 fast, (goto) 0 fast / 1 slow; B2 medium; B3 1× slow goto. Digit 2 — B0 dir
(0 CW, 1 CCW); B1 hemisphere (0 N, 1 S); B2 coarse goto.
INDI shorthand: `'0'` hi-speed goto, `'1'` lo-speed track, `'2'` lo-speed goto,
`'3'` hi-speed track.

**`f` status:** nibble 1 — B0 tracking, B1 CCW, B2 fast. Nibble 2 — B0 running,
B1 blocked. Nibble 3 — B0 initialized, B1 level switch.

### Host does all the math
- steps = angle × CPR / 360 (CPR from `:a`).
- `T1 = TMR_Freq × 360 / speed_deg_s / CPR`; above ~128× sidereal use
  `T1 = N × …` with fast bit (N from `:g`). On 2.xx boards (MC006) hi-speed
  truly moves N steps/interrupt → coarse.
- **Goto:** `f` (if running `K`, poll) → `G` → `S`/`H` (opt. `M`) → `J` → poll `f`.
- **Tracking:** (stop if direction/hi-speed change) → `G1x` → `I` → `J`; then
  update `I` on the fly. Alt-az: update both axes every 1–2 s.
- INDI quirk: clamp period ≥ 6, subtract 3 for MC 0x010600/0x010601.
- Mount codes: 0x80 GT, 0x81 Merlin, 0x82 114GT, 0x90 DOB, 0xA5 AZ-GTi…;
  handset says 128–143 = AZ GoTo series. **MC006 code unknown — log `:e1`.**
- **CPR / TMR_Freq for MC006 unknown — read at runtime** (`:a1 :a2 :b1 :g1`).

## 2. SynScan hand-controller protocol (v3.3)
RS-232 9600 8N1, handset RJ-12 port. NexStar-compatible (SkySafari/Stellarium
drivers work). Positions as fraction of revolution in hex (16-bit ≈ 19.8″, or
32-bit, upper 24 bits used). Allow up to **5 s** per reply.

| Cmd | Function | Reply |
|---|---|---|
| `E` / `e` | get RA/Dec | `34AB,12CE#` / `34AB0500,12CE0500#` |
| `Z` / `z` | get Az/Alt | same |
| `R` / `r` | GOTO RA/Dec | `#` |
| `B` / `b` | GOTO Az/Alt | `#` |
| `S` / `s` | sync RA/Dec (HC ≥ 3.37 / 4.37.03) | `#` |
| `t` / `T`+mode | get/set tracking (0 off, 1 AltAz, 2 EQ, 3 PEC) | `#` |
| `P`,3,16/17,6/7,hi,lo,0,0 | variable-rate slew (arcsec/s × 4) | `#` |
| `P`,2,16/17,36/37,rate,0,0,0 | fixed-rate slew 1–9 | `#` |
| `P`,1,16/17,254,0,0,0,2 | motor FW version | |
| `W`/`w`, `H`/`h` | set/get location, time | `#` |
| `V` | HC version (e.g. `042507#`) | |
| `m` | model code | |
| `Ka` | echo | `a#` |
| `J` | aligned? | chr(0/1)`#` |
| `L` | goto in progress? | `0`/`1#` |
| `M` | cancel goto | `#` |

(SynScan *App* Protocol on UDP/TCP 11881 controls the phone app, not the mount —
not needed.)

## 3. INDI / ASCOM references
- **`indi_skywatcherAltAzMount`** — direct motor protocol (serial or UDP 11880);
  Alignment Subsystem, iterative GOTO, park, tracking with periodic rate updates,
  "SoftPEC", turns aux encoders off. **Best behavioural reference for us.**
  Source: `indilib/indi/drivers/telescope/skywatcherAPI*.cpp`.
- `indi_eqmod_telescope` — **EQ only**, not for Star Discovery.
- `indi_synscan_telescope` — handset protocol.
- ASCOM: EQMOD (EQ only); Green Swamp Server (Synta protocol, alt-az claimed,
  unverified on MC006).

## Gotchas (Star Discovery)
- **No ST-4 port.** Guiding = converting corrections to Alt/Az rate changes;
  rarely worth it on this mount.
- **Zenith keyhole:** Az rate blows up near zenith → avoid within 5–10°.
- **Field rotation** ω = ω_sid·cos(lat)·cos(Az)/cos(Alt) → short exposures only.
- **Alignment is our job** once handset is bypassed (power-on = 0x800000 both axes).
- **FreedomFind aux encoders:** moving the tube by hand keeps alignment, but `j`
  can change under us. Disabling may give better pointing.
- **Backlash** is significant: approach from a consistent direction / overshoot
  & return / compensation on reversal.
- Always `f` → `K` → poll before `G`/`S` (else `!2`).
- **Single master** on the bus: don't run handset and our device together.
- Rates: sidereal 15.041″/s (360°/86164.0905 s), lunar ~14.685″/s, solar 15.0″/s.

## To verify on hardware
MC006 RJ-12 pinout + DROP · 3.3 V vs 5 V · mount code, CPR, TMR_Freq ·
`W`/`q` support · `J3` support · handset version (V3 or V4).
