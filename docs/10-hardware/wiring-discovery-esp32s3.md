# Wiring: XIAO ESP32S3 → Star Discovery 150P (MC006)

> First build, on a breadboard. Pinout of the mount's RJ-12 is **community-sourced**
> ([connection guide](connection-guide.md)), so **measure before connecting** (step 3).

## Idea
The box replaces the hand controller: our RJ-12 cable goes into the mount's **Hand Control**
port (where the SynScan cable normally goes). The same port gives **12 V** to power the box.
The mount's MC006 board drives the motors; we only send text commands (`:e1\r` …) at 9600 baud
on **one shared data wire** (TX and RX on the same line).

```
 MOUNT  (RJ-12 "Hand Control" port)
   │  RJ-12 6P6C cable, 1:1; one end cut, 6 wires soldered to a goldpin strip
   ▼
 ┌──────────────────────────── breadboard ───────────────────────────────┐
 │                                                                       │
 │ Vin 12V ──►|── 1N5819 ──► MP1584 IN+      OUT+ (5.0 V) ──►|── 1N5819 ──► XIAO 5V
 │ GND ──────────────────────► MP1584 IN−     OUT− ─────────────────────► XIAO GND
 │                                                                       │
 │ DATA ─────────────┬─────────────────────────────────────────────────► XIAO D7 (GPIO44, RX)
 │                   └──►|── 1N5819 ──────────────────────────────────── XIAO D6 (GPIO43, TX)
 │                     (anode at DATA, band/cathode at D6)               │
 └───────────────────────────────────────────────────────────────────────┘
 (the arrow ──►|── shows the diode; current flows in the arrow's direction)
```
- **Why a diode on TX:** TX low pulls the shared line low through the diode; TX high lets go,
  and the mount's pull-up returns the line high. RX always listens on the line, so we also hear
  our own bytes (firmware discards that echo).
- **Diode on 5 V:** stops the buck and the USB-C cable from fighting when both are connected.
- **Diode on 12 V:** reverse-polarity protection if the cable turns out to be mirrored.

### If DATA idles at 5 V (measured in step 3)
Insert the level shifter between the line and the XIAO:
```
 shifter HV  ← MP1584 OUT+ (5 V)        shifter LV  ← XIAO 3V3
 shifter GND ← GND
 shifter HV1 ← DATA (mount)
 shifter LV1 → node of D7 (RX) + diode anode (the TX diode's anode moves here)
```
At 3.3 V idle the shifter is not used.

### DROP / unused pins
Leave the other two pins unconnected at first. If the mount never answers, check whether the
MC006 uses a DROP/flow line (see [skywatcher](../20-protocols/skywatcher.md)) with the logic analyzer.

## Steps
1. **Bench, no mount:** XIAO on USB-C only; flash the link-test firmware; check the phone
   connects (Bluetooth / Wi-Fi / USB).
2. **Cable:** cut one end of the RJ-12 cable, strip the 6 wires, solder them to a 6-pin goldpin
   strip. With the multimeter (continuity), note which wire goes to which contact of the plug.
3. **Measure the mount** (HC unplugged, our cable in the Hand Control port):
   - power **off**: find **GND** (continuity to the outer sleeve of the mount's 12 V jack);
     find the **two DATA pins** (≈ 0 Ω between them);
   - power **on**: find **Vin ≈ 12 V**; read **DATA idle: ≈ 3.3 V or ≈ 5 V**.
   Write the result into this file.
4. **Set the MP1584 to 5.0 V** before connecting anything to its output: connect only Vin and GND,
   turn the trimmer while measuring OUT+, then power off.
5. **Wire** as above (3.3 V case or 5 V case). Power off while plugging RJ connectors.
6. **First words:** the firmware sends `:e1\r` and expects `=xxxxxx\r` (motor-board version).
   Then `:a1\r` / `:a2\r` (steps per revolution). Logic analyzer on DATA + GND (PulseView,
   UART 9600 8N1) if nothing comes back.

## Safety
- Never connect anything while the mount is powered; 12 V sits next to DATA.
- Never feed 12 V or 5 V straight into an XIAO pin other than 5 V (through the diode).
- Don't use the SynScan handset and our box on the mount at the same time.
