import { decodeFrame, encodeFrame, encodeMessage, Msg } from "@astrostm/protocol";
import { describe, expect, it, vi } from "vitest";
import { MountClient, MountError } from "../src/mount.js";
import { BaseTransport } from "../src/transports/types.js";
import { SimTransport } from "../src/transports/sim.js";

/** Transport that answers each request with a scripted reply (or nothing). */
class Scripted extends BaseTransport {
  readonly name = "scripted";
  replies: ((seq: number) => Uint8Array | null)[] = [];
  failSend = false;
  async connect() {}
  async close() {}
  async send(d: Uint8Array) {
    if (this.failSend) throw new Error("radio off");
    const seq = decodeFrame(d.subarray(0, -1)).seq;
    const r = this.replies.shift()?.(seq);
    if (r) setTimeout(() => this.onData(r), 0);
  }
}

describe("MountClient", () => {
  it("talks to the simulator: info, status, commands, nack → MountError", async () => {
    const t = new SimTransport({ azDeg: 30, altDeg: 40 }, 0, 10);
    await t.connect();
    const c = new MountClient(t, 500);
    expect(await c.info()).toMatchObject({ type: "info", mountKind: 0 });
    expect(await c.status()).toMatchObject({ azDeg: 30, altDeg: 40 });
    await c.command({ type: "gotoAltAz", azDeg: 31, altDeg: 41 });
    await expect(c.command({ type: "gotoAltAz", azDeg: 0, altDeg: -10 })).rejects.toThrow(/outside box limits/);
    await new Promise((r) => setTimeout(r, 400));
    expect(await c.status()).toMatchObject({ azDeg: 31, altDeg: 41 });
    await t.close();
    await expect(t.send(new Uint8Array(1))).rejects.toThrow("not connected");
  });

  it("times out, rejects on send failure, reports unexpected replies, ignores unsolicited frames", async () => {
    const t = new Scripted();
    const c = new MountClient(t, 20);
    t.replies.push(() => null);
    await expect(c.status()).rejects.toThrow(/no reply to getStatus within 20 ms/);

    t.replies.push((s) => encodeMessage(s, { type: "ack" }));
    await expect(c.status()).rejects.toThrow("unexpected reply ack to getStatus");
    t.replies.push((s) => encodeMessage(s, { type: "ack" }));
    await expect(c.info()).rejects.toThrow("unexpected reply ack to hello");
    t.replies.push((s) => encodeMessage(s, { type: "status", azDeg: 1, altDeg: 2, flags: 0 }));
    await expect(c.command({ type: "stop" })).rejects.toThrow("unexpected reply status to stop");
    t.replies.push((s) => encodeFrame({ seq: s, type: Msg.Status, payload: new Uint8Array(1) }));
    await expect(c.status()).rejects.toThrow(/expected 9/);

    t.onData(encodeMessage(250, { type: "ack" })); // nobody waiting → ignored

    t.failSend = true;
    await expect(c.command({ type: "stop" })).rejects.toThrow("radio off");

    t.failSend = false;
    t.replies.push(() => null);
    const pending = c.status();
    c.close();
    await expect(pending).rejects.toThrow(MountError);
  });

  it("sequence numbers wrap at 255", async () => {
    const t = new Scripted();
    const c = new MountClient(t, 50);
    const seqs: number[] = [];
    for (let i = 0; i < 257; i++) t.replies.push((s) => { seqs.push(s); return encodeMessage(s, { type: "ack" }); });
    for (let i = 0; i < 257; i++) await c.command({ type: "stop" });
    expect(seqs.includes(255)).toBe(true);
    expect(seqs.slice(-3)).toEqual([255, 0, 1]); // 1…255, then wraps to 0

  });
});
