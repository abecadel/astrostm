import { encodeFrame, type Frame } from "./frame.js";

/**
 * astrostm phone ↔ box messages, carried in frames (see frame.ts). Payloads are
 * little-endian. Every request gets exactly one reply with the same seq:
 * Ack/Nack, Info or Status.
 */
export const Msg = {
  Ack: 0x03,       // ← u8 0
  Nack: 0x04,      // ← u8 code, utf-8 reason
  Hello: 0x05,     // → (empty)
  Info: 0x06,      // ← u16 firmware, u8 mount kind, u8 capability flags
  Status: 0x10,    // ← f32 az°, f32 alt°, u8 flags
  GetStatus: 0x11, // → (empty)
  Stop: 0x20,      // → (empty) — always honoured
  Jog: 0x21,       // → u8 axis (0 az, 1 alt), f32 rate °/s (0 = stop axis)
  GotoAltAz: 0x22, // → f32 az°, f32 alt°  (pointing-model-corrected mount coordinates)
} as const;

export const MountKind = { Simulator: 0, SkyWatcherAltAz: 1, IOptronV25: 2 } as const;
export const Cap = { Goto: 1, Jog: 2, Tracking: 4, PulseGuide: 8 } as const;
export const StatusFlag = { Slewing: 1, Tracking: 2, LimitHit: 4 } as const;
export const NackCode = { Unknown: 1, BadPayload: 2, Limit: 3, Busy: 4 } as const;

export type Message =
  | { type: "ack" }
  | { type: "nack"; code: number; reason: string }
  | { type: "hello" }
  | { type: "info"; firmware: number; mountKind: number; caps: number }
  | { type: "status"; azDeg: number; altDeg: number; flags: number }
  | { type: "getStatus" }
  | { type: "stop" }
  | { type: "jog"; axis: 0 | 1; rateDegS: number }
  | { type: "gotoAltAz"; azDeg: number; altDeg: number };

const enc = new TextEncoder();
const dec = new TextDecoder();

function payload(m: Message): [number, Uint8Array] {
  const b = (n: number) => { const a = new Uint8Array(n); return [a, new DataView(a.buffer)] as const; };
  switch (m.type) {
    case "ack": return [Msg.Ack, new Uint8Array([0])];
    case "nack": { const r = enc.encode(m.reason); const a = new Uint8Array(1 + r.length); a[0] = m.code; a.set(r, 1); return [Msg.Nack, a]; }
    case "hello": return [Msg.Hello, new Uint8Array()];
    case "info": { const [a, v] = b(4); v.setUint16(0, m.firmware, true); a[2] = m.mountKind; a[3] = m.caps; return [Msg.Info, a]; }
    case "status": { const [a, v] = b(9); v.setFloat32(0, m.azDeg, true); v.setFloat32(4, m.altDeg, true); a[8] = m.flags; return [Msg.Status, a]; }
    case "getStatus": return [Msg.GetStatus, new Uint8Array()];
    case "stop": return [Msg.Stop, new Uint8Array()];
    case "jog": { const [a, v] = b(5); a[0] = m.axis; v.setFloat32(1, m.rateDegS, true); return [Msg.Jog, a]; }
    case "gotoAltAz": { const [a, v] = b(8); v.setFloat32(0, m.azDeg, true); v.setFloat32(4, m.altDeg, true); return [Msg.GotoAltAz, a]; }
  }
}

export function encodeMessage(seq: number, m: Message): Uint8Array {
  const [type, p] = payload(m);
  return encodeFrame({ seq, type, payload: p });
}

export class MessageError extends Error {}

/** Decode a frame into a message. Throws MessageError for unknown types or wrong payload sizes. */
export function decodeMessage(f: Frame): Message {
  const p = f.payload;
  const v = new DataView(p.buffer, p.byteOffset, p.byteLength);
  const need = (n: number) => { if (p.length !== n) throw new MessageError(`type 0x${f.type.toString(16)}: payload ${p.length} B, expected ${n}`); };
  switch (f.type) {
    case Msg.Ack: return { type: "ack" };
    case Msg.Nack:
      if (p.length < 1) throw new MessageError("nack without code");
      return { type: "nack", code: p[0]!, reason: dec.decode(p.subarray(1)) };
    case Msg.Hello: need(0); return { type: "hello" };
    case Msg.Info: need(4); return { type: "info", firmware: v.getUint16(0, true), mountKind: p[2]!, caps: p[3]! };
    case Msg.Status: need(9); return { type: "status", azDeg: v.getFloat32(0, true), altDeg: v.getFloat32(4, true), flags: p[8]! };
    case Msg.GetStatus: need(0); return { type: "getStatus" };
    case Msg.Stop: need(0); return { type: "stop" };
    case Msg.Jog:
      need(5);
      if (p[0]! > 1) throw new MessageError(`bad axis ${p[0]}`);
      return { type: "jog", axis: p[0] as 0 | 1, rateDegS: v.getFloat32(1, true) };
    case Msg.GotoAltAz: need(8); return { type: "gotoAltAz", azDeg: v.getFloat32(0, true), altDeg: v.getFloat32(4, true) };
    default: throw new MessageError(`unknown message type 0x${f.type.toString(16)}`);
  }
}
