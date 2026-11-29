import {
  Cap, decodeMessage, encodeMessage, FrameDecoder, MountKind, NackCode, StatusFlag, type Frame, type Message,
} from "@astrostm/protocol";

export interface SimBoxOptions {
  slewDegS: number;   // GoTo speed per axis
  minAltDeg: number;  // hard altitude limits enforced by the box itself
  maxAltDeg: number;
  azDeg: number;      // initial pointing
  altDeg: number;
}
export const DEFAULT_SIM: SimBoxOptions = { slewDegS: 4, minAltDeg: 0, maxAltDeg: 89, azDeg: 0, altDeg: 0 };

const norm360 = (d: number) => ((d % 360) + 360) % 360;
const azDelta = (from: number, to: number) => ((norm360(to - from) + 540) % 360) - 180; // shortest signed path

/**
 * Simulated astrostm box with an alt-az mount. Speaks the real message protocol over bytes,
 * so the app and e2e tests exercise exactly the code paths a real box will.
 * It mirrors the firmware's own safety rule: it refuses targets outside its altitude limits
 * and stops a jog that runs into a limit.
 */
export class SimBox {
  readonly opts: SimBoxOptions;
  az: number;
  alt: number;
  target: { az: number; alt: number } | null = null;
  jog: [number, number] = [0, 0];
  limitHit = false;
  /** Bytes the box sends back. */
  onSend: (bytes: Uint8Array) => void = () => {};
  private decoder = new FrameDecoder((f) => this.handle(f), () => {});

  constructor(opts: Partial<SimBoxOptions> = {}) {
    this.opts = { ...DEFAULT_SIM, ...opts };
    this.az = this.opts.azDeg;
    this.alt = this.opts.altDeg;
  }

  receive(bytes: Uint8Array): void { this.decoder.push(bytes); }

  get flags(): number {
    return (this.target ? StatusFlag.Slewing : 0) | (this.jog[0] || this.jog[1] ? StatusFlag.Slewing : 0) | (this.limitHit ? StatusFlag.LimitHit : 0);
  }

  private reply(seq: number, m: Message) { this.onSend(encodeMessage(seq, m)); }

  private handle(f: Frame) {
    let m: Message;
    try {
      m = decodeMessage(f);
    } catch (e) {
      return this.reply(f.seq, { type: "nack", code: NackCode.BadPayload, reason: (e as Error).message });
    }
    switch (m.type) {
      case "hello":
        return this.reply(f.seq, { type: "info", firmware: 0x0001, mountKind: MountKind.Simulator, caps: Cap.Goto | Cap.Jog });
      case "getStatus":
        return this.reply(f.seq, { type: "status", azDeg: this.az, altDeg: this.alt, flags: this.flags });
      case "stop":
        this.target = null;
        this.jog = [0, 0];
        return this.reply(f.seq, { type: "ack" });
      case "jog":
        this.target = null;
        this.jog[m.axis] = m.rateDegS;
        this.limitHit = false;
        return this.reply(f.seq, { type: "ack" });
      case "gotoAltAz": {
        const { minAltDeg: lo, maxAltDeg: hi } = this.opts;
        if (!(m.altDeg >= lo && m.altDeg <= hi)) {
          return this.reply(f.seq, { type: "nack", code: NackCode.Limit, reason: `altitude ${m.altDeg.toFixed(1)}° outside box limits ${lo}…${hi}°` });
        }
        this.jog = [0, 0];
        this.limitHit = false;
        this.target = { az: norm360(m.azDeg), alt: m.altDeg };
        return this.reply(f.seq, { type: "ack" });
      }
      default:
        return this.reply(f.seq, { type: "nack", code: NackCode.Unknown, reason: `unsupported request ${m.type}` });
    }
  }

  /** Advance the simulation by dt seconds. */
  step(dt: number): void {
    if (this.target) {
      const max = this.opts.slewDegS * dt;
      const dAz = azDelta(this.az, this.target.az), dAlt = this.target.alt - this.alt;
      this.az = norm360(this.az + Math.max(-max, Math.min(max, dAz)));
      this.alt += Math.max(-max, Math.min(max, dAlt));
      if (Math.abs(dAz) <= max && Math.abs(dAlt) <= max) this.target = null;
      return;
    }
    this.az = norm360(this.az + this.jog[0] * dt);
    const alt = this.alt + this.jog[1] * dt;
    const clamped = Math.max(this.opts.minAltDeg, Math.min(this.opts.maxAltDeg, alt));
    if (clamped !== alt) { this.jog[1] = 0; this.limitHit = true; }
    this.alt = clamped;
  }
}
