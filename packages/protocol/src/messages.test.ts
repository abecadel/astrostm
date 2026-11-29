import { describe, expect, it } from "vitest";
import { decodeFrame, decodeMessage, encodeFrame, encodeMessage, Msg, MessageError, type Message } from "./index.js";

const roundTrip = (m: Message) => decodeMessage(decodeFrame(encodeMessage(9, m).subarray(0, -1)));

describe("messages", () => {
  it.each<Message>([
    { type: "ack" },
    { type: "nack", code: 3, reason: "below horizon (5.0° < 10°) — ąęś" },
    { type: "hello" },
    { type: "info", firmware: 0x0102, mountKind: 1, caps: 3 },
    { type: "status", azDeg: 123.5, altDeg: 45.25, flags: 5 },
    { type: "getStatus" },
    { type: "stop" },
    { type: "jog", axis: 1, rateDegS: -0.5 },
    { type: "gotoAltAz", azDeg: 359.5, altDeg: 12.75 },
  ])("round-trips %j", (m) => {
    expect(roundTrip(m)).toEqual(m);
  });

  it("keeps the sequence number", () => {
    expect(decodeFrame(encodeMessage(200, { type: "stop" }).subarray(0, -1)).seq).toBe(200);
  });

  it("rejects unknown types, bad sizes and bad axes", () => {
    const frame = (type: number, payload: number[]) => decodeFrame(encodeFrame({ seq: 1, type, payload: Uint8Array.from(payload) }).subarray(0, -1));
    expect(() => decodeMessage(frame(0x7f, []))).toThrow(MessageError);
    expect(() => decodeMessage(frame(Msg.Status, [1, 2]))).toThrow(/expected 9/);
    expect(() => decodeMessage(frame(Msg.Nack, []))).toThrow(/without code/);
    expect(() => decodeMessage(frame(Msg.Jog, [2, 0, 0, 0, 0]))).toThrow(/bad axis/);
  });
});
