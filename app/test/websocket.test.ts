import { describe, expect, it, vi } from "vitest";
import { WebSocketTransport } from "../src/transports/websocket.js";

class FakeWS {
  static OPEN = 1;
  static last: FakeWS;
  readyState = 0;
  binaryType = "blob";
  sent: unknown[] = [];
  onopen?: () => void;
  onerror?: () => void;
  onclose?: (e: { code: number }) => void;
  onmessage?: (e: { data: unknown }) => void;
  constructor(public url: string) { FakeWS.last = this; }
  send(d: unknown) { this.sent.push(d); }
  close() { this.readyState = 3; this.onclose?.({ code: 1000 }); }
}

describe("WebSocketTransport", () => {
  it("connects, receives binary only, sends and closes", async () => {
    vi.stubGlobal("WebSocket", FakeWS);
    const t = new WebSocketTransport("ws://192.168.4.1:81/");
    const got: number[][] = [];
    const closed = vi.fn();
    t.onData = (d) => got.push([...d]);
    t.onClose = closed;
    const p = t.connect();
    const ws = FakeWS.last;
    expect(ws.binaryType).toBe("arraybuffer");
    ws.readyState = 1;
    ws.onopen!();
    await p;
    ws.onmessage!({ data: new Uint8Array([4, 5]).buffer });
    ws.onmessage!({ data: "text is ignored" });
    expect(got).toEqual([[4, 5]]);
    await t.send(new Uint8Array([6]));
    expect(ws.sent.length).toBe(1);
    await t.close();
    expect(closed).toHaveBeenCalledWith("WebSocket closed (1000)");
  });

  it("rejects on error and when sending while not open", async () => {
    vi.stubGlobal("WebSocket", FakeWS);
    const t = new WebSocketTransport("ws://10.0.0.1/");
    const p = t.connect();
    FakeWS.last.onerror!();
    await expect(p).rejects.toThrow("WebSocket error (ws://10.0.0.1/)");
    await expect(t.send(new Uint8Array(1))).rejects.toThrow("not connected");
    await expect(new WebSocketTransport("ws://x/").send(new Uint8Array(1))).rejects.toThrow("not connected");
    await expect(new WebSocketTransport("ws://x/").close()).resolves.toBeUndefined();
  });
});
