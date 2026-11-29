import { describe, expect, it } from "vitest";
import { cobsDecode, cobsEncode, crc16, decodeFrame, encodeFrame, FrameDecoder, MsgType, type Frame } from "./index.js";

const bytes = (...b: number[]) => Uint8Array.from(b);

describe("COBS", () => {
  it.each([
    [[0x00], [0x01, 0x01]],
    [[0x00, 0x00], [0x01, 0x01, 0x01]],
    [[0x11, 0x22, 0x00, 0x33], [0x03, 0x11, 0x22, 0x02, 0x33]],
    [[0x11, 0x22, 0x33, 0x44], [0x05, 0x11, 0x22, 0x33, 0x44]],
    [[0x11, 0x00, 0x00, 0x00], [0x02, 0x11, 0x01, 0x01, 0x01]],
  ])("encodes %j", (input, expected) => {
    expect([...cobsEncode(Uint8Array.from(input))]).toEqual(expected);
    expect([...cobsDecode(Uint8Array.from(expected))]).toEqual(input);
  });

  it("round-trips 254/255/600-byte runs without zeros", () => {
    for (const n of [253, 254, 255, 600]) {
      const data = Uint8Array.from({ length: n }, (_, i) => (i % 255) + 1);
      const enc = cobsEncode(data);
      expect(enc.includes(0)).toBe(false);
      expect([...cobsDecode(enc)]).toEqual([...data]);
    }
  });

  it("round-trips random data", () => {
    for (let t = 0; t < 200; t++) {
      const data = Uint8Array.from({ length: Math.floor(Math.random() * 700) }, () => Math.floor(Math.random() * 256));
      expect([...cobsDecode(cobsEncode(data))]).toEqual([...data]);
    }
  });

  it("rejects malformed input", () => {
    expect(() => cobsDecode(bytes(0x05, 0x11))).toThrow();
    expect(() => cobsDecode(bytes(0x02, 0x00))).toThrow();
  });
});

describe("CRC16", () => {
  it("matches CCITT-FALSE check value", () => {
    expect(crc16(new TextEncoder().encode("123456789"))).toBe(0x29b1);
  });
});

describe("frames", () => {
  it("round-trips and detects corruption", () => {
    const wire = encodeFrame({ seq: 7, type: MsgType.Ping, payload: bytes(0, 1, 2, 0, 255) });
    expect(wire[wire.length - 1]).toBe(0);
    expect(wire.subarray(0, -1).includes(0)).toBe(false);
    const f = decodeFrame(wire.subarray(0, -1));
    expect(f).toMatchObject({ version: 1, seq: 7, type: MsgType.Ping });
    expect([...f.payload]).toEqual([0, 1, 2, 0, 255]);

    const bad = wire.slice(0, -1);
    bad[3] ^= 0x40;
    expect(() => decodeFrame(bad)).toThrow();
  });

  it("stream decoder handles arbitrary chunking and noise", () => {
    const frames: Frame[] = [];
    const errors: Error[] = [];
    const dec = new FrameDecoder((f) => frames.push(f), (e) => errors.push(e));
    const a = encodeFrame({ seq: 1, type: MsgType.Ping, payload: bytes(1, 2, 3) });
    const b = encodeFrame({ seq: 2, type: MsgType.Status, payload: new Uint8Array(300).fill(9) });
    const stream = Uint8Array.from([0x42, 0x13, 0x00, ...a, ...b]); // leading garbage frame
    for (let i = 0; i < stream.length; i += 7) dec.push(stream.subarray(i, i + 7));
    expect(frames.map((f) => f.seq)).toEqual([1, 2]);
    expect(frames[1]!.payload.length).toBe(300);
    expect(errors.length).toBe(1);
  });
});
