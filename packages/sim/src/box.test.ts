import { decodeFrame, decodeMessage, encodeFrame, encodeMessage, FrameDecoder, Msg, NackCode, StatusFlag, type Message } from "@astrostm/protocol";
import { describe, expect, it } from "vitest";
import { SimBox } from "./index.js";

function harness(opts = {}) {
  const box = new SimBox(opts);
  const replies: { seq: number; m: Message }[] = [];
  const dec = new FrameDecoder((f) => replies.push({ seq: f.seq, m: decodeMessage(f) }));
  box.onSend = (b) => dec.push(b);
  let seq = 0;
  const send = (m: Message) => { box.receive(encodeMessage(++seq, m)); return replies.at(-1)!; };
  return { box, replies, send };
}

describe("SimBox", () => {
  it("answers hello and status with the request's seq", () => {
    const { send } = harness({ azDeg: 10, altDeg: 20 });
    expect(send({ type: "hello" })).toMatchObject({ seq: 1, m: { type: "info", mountKind: 0 } });
    expect(send({ type: "getStatus" })).toEqual({ seq: 2, m: { type: "status", azDeg: 10, altDeg: 20, flags: 0 } });
  });

  it("slews to a GoTo target along the shortest azimuth path and stops there", () => {
    const { box, send } = harness({ azDeg: 350, altDeg: 10, slewDegS: 5 });
    expect(send({ type: "gotoAltAz", azDeg: 10, altDeg: 20 }).m).toEqual({ type: "ack" });
    expect(box.flags & StatusFlag.Slewing).toBeTruthy();
    box.step(1);
    expect(box.az).toBeCloseTo(355, 6); // went +5 through north, not −340
    expect(box.alt).toBeCloseTo(15, 6);
    box.step(10);
    expect(box.az).toBeCloseTo(10, 6);
    expect(box.alt).toBeCloseTo(20, 6);
    expect(box.target).toBeNull();
    expect(box.flags).toBe(0);
  });

  it("refuses GoTo outside its altitude limits (box-side safety)", () => {
    const { send } = harness();
    const r = send({ type: "gotoAltAz", azDeg: 0, altDeg: -3 }).m;
    expect(r).toMatchObject({ type: "nack", code: NackCode.Limit });
    expect(send({ type: "gotoAltAz", azDeg: 0, altDeg: Number.NaN }).m).toMatchObject({ type: "nack" });
    expect(send({ type: "gotoAltAz", azDeg: 0, altDeg: 89.5 }).m).toMatchObject({ type: "nack" });
  });

  it("jogs, stops at limits, and Stop clears everything", () => {
    const { box, send } = harness({ altDeg: 1 });
    send({ type: "jog", axis: 0, rateDegS: -2 });
    send({ type: "jog", axis: 1, rateDegS: -1 });
    box.step(0.5);
    expect(box.az).toBeCloseTo(359, 6);
    expect(box.alt).toBeCloseTo(0.5, 6);
    box.step(1);
    expect(box.alt).toBe(0);
    expect(box.jog[1]).toBe(0);
    expect(box.flags & StatusFlag.LimitHit).toBeTruthy();
    send({ type: "jog", axis: 1, rateDegS: 1 });
    expect(box.limitHit).toBe(false);
    box.step(100);
    expect(box.alt).toBe(89);
    send({ type: "gotoAltAz", azDeg: 5, altDeg: 5 });
    expect(send({ type: "stop" }).m).toEqual({ type: "ack" });
    expect(box.target).toBeNull();
    expect(box.jog).toEqual([0, 0]);
  });

  it("nacks malformed and unsupported requests", () => {
    const { box, replies, send } = harness();
    box.receive(encodeFrame({ seq: 77, type: Msg.Status, payload: new Uint8Array(2) }));
    expect(replies.at(-1)).toMatchObject({ seq: 77, m: { type: "nack", code: NackCode.BadPayload } });
    expect(send({ type: "ack" }).m).toMatchObject({ type: "nack", code: NackCode.Unknown, reason: "unsupported request ack" });
    box.receive(new Uint8Array([5, 1, 2, 0])); // corrupt frame: ignored silently
    expect(replies.length).toBe(2);
    expect(decodeFrame(encodeMessage(1, { type: "stop" }).subarray(0, -1)).type).toBe(Msg.Stop);
  });

  it("default onSend is a no-op", () => {
    expect(() => new SimBox().receive(encodeMessage(1, { type: "hello" }))).not.toThrow();
  });
});
