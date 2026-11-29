import { cobsDecode, cobsEncode } from "./cobs.js";
import { crc16 } from "./crc16.js";

/**
 * astrostm link frame (identical on BLE, USB, WebSocket, UART between ESP32 and STM32):
 *
 *   wire  = COBS( version | seq | type | payload… | crc16_hi | crc16_lo ) 0x00
 *
 * - version: protocol version (1)
 * - seq:     0–255, echoed in responses to match request/response
 * - type:    message type (see MsgType)
 * - crc16:   CRC-16/CCITT-FALSE over version..payload
 */
export const PROTOCOL_VERSION = 1;

export const MsgType = {
  Ping: 0x01,
  Pong: 0x02,
  Ack: 0x03,
  Nack: 0x04,
  Status: 0x10,
  Stop: 0x20, // always honoured, never rate-limited
} as const;
export type MsgTypeValue = (typeof MsgType)[keyof typeof MsgType];

export interface Frame {
  version: number;
  seq: number;
  type: number;
  payload: Uint8Array;
}

export function encodeFrame(f: Omit<Frame, "version"> & { version?: number }): Uint8Array {
  const body = new Uint8Array(3 + f.payload.length + 2);
  body[0] = f.version ?? PROTOCOL_VERSION;
  body[1] = f.seq & 0xff;
  body[2] = f.type & 0xff;
  body.set(f.payload, 3);
  const crc = crc16(body.subarray(0, 3 + f.payload.length));
  body[body.length - 2] = crc >> 8;
  body[body.length - 1] = crc & 0xff;
  const enc = cobsEncode(body);
  const wire = new Uint8Array(enc.length + 1);
  wire.set(enc, 0);
  wire[enc.length] = 0;
  return wire;
}

export class FrameError extends Error {}

/** Decode a single COBS block (no delimiter). */
export function decodeFrame(block: Uint8Array): Frame {
  const body = cobsDecode(block);
  if (body.length < 5) throw new FrameError("frame too short");
  const data = body.subarray(0, body.length - 2);
  const got = (body[body.length - 2]! << 8) | body[body.length - 1]!;
  const want = crc16(data);
  if (got !== want) throw new FrameError(`crc mismatch: got ${got.toString(16)}, want ${want.toString(16)}`);
  return { version: data[0]!, seq: data[1]!, type: data[2]!, payload: data.slice(3) };
}

/**
 * Incremental decoder: feed arbitrary chunks (BLE notifications, USB packets),
 * get complete frames. Corrupt frames are reported via onError and skipped.
 */
export class FrameDecoder {
  private buf: number[] = [];
  constructor(
    private onFrame: (f: Frame) => void,
    private onError: (e: Error) => void = () => {},
    private maxLen = 4096,
  ) {}

  push(chunk: Uint8Array): void {
    for (let i = 0; i < chunk.length; i++) {
      const b = chunk[i]!;
      if (b === 0) {
        if (this.buf.length > 0) {
          try {
            this.onFrame(decodeFrame(Uint8Array.from(this.buf)));
          } catch (e) {
            this.onError(e as Error);
          }
        }
        this.buf = [];
      } else {
        this.buf.push(b);
        if (this.buf.length > this.maxLen) {
          this.onError(new FrameError("frame too long, resyncing"));
          this.buf = [];
        }
      }
    }
  }
}
