# Connection guide

> ⚠ **Measure before connecting anything.** RJ pin numbering is mirrored between
> sources, and 12 V sits next to the data pins on the Sky-Watcher RJ-12. Wrong
> wiring can damage the mount. Tags: **[OFFICIAL]** vendor doc,
> **[COMMUNITY]** reverse-engineered, **[INFERRED]** reconciled by us.

## 1. Star Discovery 150P (old, non-WiFi, MC006)

### Option A (target): replace the hand controller
Unplug the SynScan HC, plug our device into the mount's RJ-12 "Hand Control"
port, talk the motor-controller protocol directly. This is exactly what
Sky-Watcher's own SynScan WiFi/USB adapters do (the WiFi one is an ESP8266).

**Mount RJ-12 pinout [COMMUNITY, Orgjvr/SyntrekWifi + EQMOD, INFERRED match]**

| Pin (Orgjvr: 1 nearest board RJ-45) | Signal | Same pin, EQMOD numbering |
|---|---|---|
| 1 | flow-control / DROP? (unused by Orgjvr) | 6 |
| 2 | **GND** | 5 |
| 3 | **DATA** (TX+RX tied) | 4 |
| 4 | **Vin ≈ 12 V** | 3 |
| 5 | **DATA** (bridged to pin 3) | 2 |
| 6 | NC | 1 |

Sources: https://github.com/Orgjvr/SyntrekWifi , http://eq-mod.sourceforge.net/eqdirect2.htm

- **Logic level unknown for MC006.** Evidence (Orgjvr's 3.3 V ESP8266 direct,
  Sky-Watcher ESP-based adapter) suggests 3.3 V-compatible. Measure: ~3.3 V →
  direct; ~5 V → **BSS138** bidirectional shifter (not TXS0108).
- 9600 8N1; you'll see your own echo → discard sent bytes.
- STM32: USART single-wire half-duplex (`HAL_HalfDuplex_Init`), TX as AF
  open-drain, 4.7–10 kΩ pull-up to 3.3 V; prefer an FT (5 V-tolerant) pin.
- If the board uses DROP (official doc: master pulls DROP low during a
  transaction) — identify it during sniffing.
- Vin can power a low-power box (ESP32 ~50–100 mA @ 12 V) via a buck; bigger
  boxes should take 12 V from their own input/Y-splitter.

```
STM32 USARTx_TX (AF open-drain, HDSEL) ──┬──────────► RJ12 DATA
                       3V3 ──[4k7]───────┘
STM32 GND ─────────────────────────────────────────► RJ12 GND
RJ12 Vin (≈12V) ──[fuse]──► buck ──► 5V   (optional, low-power only)
If DATA idles at 5 V: BSS138 shifter between MCU and DATA.

ESP32 variant:  ESP_TX ──|<── (BAT54, cathode at ESP_TX) ── DATA ── ESP_RX
```

### Option B (safe first test): keep the SynScan V4 HC
Use the HC's RJ-12 **multi-purpose port** (RS-232) **[OFFICIAL, SynScan V4
manual App. III/IV]**:

| HC RJ-12 pin | Signal |
|---|---|
| 1 | SHUTTER (opto) |
| 2 | **TX (RS-232)** |
| 3 | **GND** |
| 4 | COMMON (shutter) |
| 5 | **RX (RS-232)** |
| 6 | Vpp+ (supply − 0.7 V, **100 mA max**) |

- MAX3232 required. 9600 8N1. Loop-back test: short 2↔5.
- Normal mode → SynScan handset protocol (HC does alignment).
  **PC Direct mode** (Utility → PC Direct) → motor protocol passes through.
- 100 mA is enough for an ESP32-C3 bridge (≥ 470 µF on 3.3 V), not for an H7.

HC "Mount" RJ-45 (for building a cable that replaces the HC): 1 GND, 3 DROP,
5 RX(TTL), 6 TX(TTL), 8 Vpp+ (from a garbled PDF extraction — read the original
figure). Manual:
https://cdn.shopify.com/s/files/1/0080/7095/5123/files/Synscan_V4_Hand_Control_Manual_SSHCV4-F-161208V1-EN.pdf

### Verification procedure (do this first)
1. Make a tap lead: RJ-12 plug → screw-terminal breakout. Most phone cables are
   **reversed** — ring out every pin.
2. Mount **off**: continuity from each pin to the 12 V jack sleeve → GND.
3. Mount off: find two pins at ~0 Ω to each other → bridged DATA pair.
4. Mount **on**, no HC: measure each pin to GND → ~12 V = Vin; DATA idle
   3.3 V or 5 V.
5. Put the HC back through the tap; sniff DATA with a logic analyzer
   (PulseView, UART 9600 8N1). Expect `:e1\r`-style commands and `=`/`!` replies.
   Note HC version, mount code (`:e1` reply), CPR (`:a1`/`:a2`).

## 2. iOptron CEM25P

Keep the 8408 HC in HBX. Connect our device to the **HC's RJ-9 (4P4C) RS-232
port** — there's no documented way to reach the main board without the HC.

**RJ-9 wiring [OFFICIAL, iOptron CEM25 StarCatUpgrade PDF]** — DB9 2/3/5 ↔ RJ9 4/3/1

| RJ-9 pin (HC) | Signal | → MAX3232 |
|---|---|---|
| 1 | GND | GND |
| 2 | GND / NC | — |
| 3 | HC **RXD** | T1OUT |
| 4 | HC **TXD** | R1IN |

- True RS-232; MAX3232 @ 3.3 V gives ±5.5 V (iOptron wants ≥ 5 V). 9600 8N1.
- Sanity check: HC TXD idles at about −5…−9 V.
- ⚠ other brands' RJ-9 cables look identical but are wired differently.
- Prior art: AstroLink (ESP32 + MAX3232, iOptron SmartEQ Pro).

```
MCU 3V3 UART TX ──► MAX3232 T1IN  T1OUT ──► RJ9 pin 3 (HC RXD)
MCU 3V3 UART RX ◄── MAX3232 R1OUT R1IN  ◄── RJ9 pin 4 (HC TXD)
GND ─────────────────────────────────────── RJ9 pin 1
MAX3232 VCC = 3.3 V, 4× 0.1 µF charge-pump caps
```

**Power from iOptron Port (6P6C)** — StarFi uses +12 V = pin 1, GND = pin 4
(documented for SmartEQ). Likely same on CEM25P, **unconfirmed — measure**.

**ST-4 guide port (RA unit, RJ-12)** — SBIG pinout; check manual Fig. 22:

| Pin | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Signal | NC | GND common | RA+ (W) | Dec+ (N) | Dec− (S) | RA− (E) |

Inputs are pulled up in the mount, active-low → open-collector/opto to pin 2.
Serial pulse guiding (`:Mn/s/e/wXXXXX#`) makes ST-4 optional.

```
GPIO ──[330Ω–1k]──► opto LED anode │ cathode ──► MCU GND
                    opto C ──► ST-4 pin 3/4/5/6
                    opto E ──► ST-4 pin 2 (mount GND)
(TLP291-4 or 4× PC817; ULN2003 works but is not isolated)
```

⚠ Never plug ST-4 into the CEM25P "iOptron Port".

## 3. Power entry (both)
```
12V IN (5.5/2.1, centre +)
  │
 [F1 PTC 1.1–2 A or blade fuse]
  │
 [Q1 P-MOSFET reverse polarity: AO3401 (<2 A) / SQ2351ES; gate→GND 10k, 12V zener G-S]
  │
 [D1 TVS SMBJ15A] ── [100 µF/25 V]
  │
  ├──► 12 V pass-through to mount (Y-splitter) / focuser driver VM
  └──► [Buck 12→5 V: Pololu D24V22F5 or MP1584] ──► 5 V ──► board VIN
```

## Safety rules
1. Measure before connecting; 12 V is adjacent to data on the SW RJ-12.
2. Never put RS-232 (±9 V) on the Sky-Watcher TTL bus; never TTL straight to
   the iOptron HC.
3. ESP32, Arduino GIGA, Portenta I/O are **not** 5 V tolerant. STM32 FT pins
   are — only while VDD is up.
4. Power off before plugging/unplugging RJ connectors.
5. Nothing into CEM25P HBX / iOptron Port that isn't designed for it.
6. Fuse every 12 V branch.
7. One master per bus — don't run the HC and our device on the SW motor bus
   together.
8. One shared supply for mount + box to avoid ground offsets.
