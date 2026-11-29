# Client-facing protocols (what our device should *speak*)

> So that existing apps (SkySafari, Stellarium, NINA, KStars, SynScan app, PHD2)
> can drive our device without new drivers. Research date 2026-11.

## LX200 (Meade) — minimal set for SkySafari / Stellarium
Commands `:`…`#`. Reference: INDI SkySafari bridge
(`indilib/indi/drivers/auxiliary/skysafari.cpp`), Meade/Autostar command set
https://www.weasner.com/etx/autostar/2010/AutostarSerialProtocol2007oct.pdf

| Cmd | Reply |
|---|---|
| `:GR#` | `HH:MM:SS#` (low precision `HH:MM.T#`) |
| `:GD#` | `sDD*MM:SS#` (accept `*`, `:`, `ß`) |
| `:SrHH:MM:SS#` / `:SdsDD*MM:SS#` | `1` |
| `:MS#` | `0` OK, `1<msg>#` below horizon, `2<msg>#` other |
| `:CM#` | sync message ending `#` |
| `:Q#`, `:Qn# :Qs# :Qe# :Qw#` | — |
| `:Mn# :Ms# :Me# :Mw#` | — |
| `:RG# :RC# :RM# :RS#` | rate guide/center/find/slew |
| `:St :Sg :SG :SL :SC` | `1` (site, time) |
| optional `:U# :GVP# :GVN# :Mg[nsew]DDDD#` | precision, product, pulse guide |

- Add **OnStep extensions** (`:GX..#`, `:SX..#`) later for INDI
  `lx200_OnStep` / OnStep app compatibility.
- Transport: TCP. Port **4030** (SkyFi convention); INDI bridge uses **9624**
  and answers SkyFi discovery on **UDP 4031** — implement for auto-discovery.
  SkySafari reconnects per command. "4060" unconfirmed.
- Stellarium: LX200/NexStar over serial, binary protocol TCP 10001, INDI, ASCOM.

## ASCOM Alpaca
- REST: `GET/PUT /api/v1/telescope/0/<member>` with `ClientID`,
  `ClientTransactionID`; JSON reply `Value`, `ErrorNumber`, `ErrorMessage`.
- Discovery: UDP broadcast `alpacadiscovery1` → port **32227**, reply
  `{"AlpacaPort":n}`. Management: `/management/v1/configureddevices`. `/setup` page.
- Clients: **SkySafari 7 (native)**, NINA, SharpCap, CCDciel, KStars, Stellarium.
- Validate with **ConformU**. Ref impl: TinyAlpacaServer (MIT),
  esp32-idf-ascom-alpaca.
- https://ascom-standards.org/AlpacaDeveloper/ASCOMAlpacaAPIReference.html

## SynScan emulation (optional)
- UDP **11880**: raw motor-controller `:` protocol, one cmd per datagram (what
  the SynScan WiFi dongle does). Emulating it lets the SynScan Pro app / ASIAIR
  drive the old Discovery through our box. See [skywatcher.md](skywatcher.md).
- Or NexStar/SynScan handset protocol for SkySafari "SynScan" driver.

## Moonlite (focuser)
`:GP#` position (4 hex), `:SNxxxx#` set target, `:FG#` go, `:FQ#` stop, `:GI#`
moving, `:GT#` temp. (Don't confuse with LX200 `:SN` site name.) Verify
spellings vs INDI `moonlite.cpp`.

## PHD2 interop
JSON-RPC 2.0 + events, TCP **4400**. Our device needs to be a pulse-guide
target (ST-4 out, LX200 `:Mg`, Alpaca `PulseGuide`).

## ST-4 electrical
- RJ-12 6P6C de-facto pinout: 1 NC, 2 GND/common, 3 RA+ (W), 4 Dec+ (N),
  5 Dec− (S), 6 RA− (E). ⚠ some sources reverse numbering ("SBIG order") —
  verify per mount.
- Mount pulls lines high (~5 V); guider shorts to common (active-low).
- Drive with **optocouplers (PC817) or open-drain MOSFETs**, never push-pull.
- CEM25P has ST-4; Star Discovery does **not**.

## Our own app channel
WebSocket + JSON (status push 2–10 Hz, commands), BLE GATT for provisioning /
fallback, mDNS `astrostm.local`. See
[../50-architecture/phone-app-tech.md](../50-architecture/phone-app-tech.md).
