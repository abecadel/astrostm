import { describe, expect, it, vi } from "vitest";
import { RelayTransport } from "../src/transports/relay.js";

const RELAY = "http://192.168.4.1/relay.html";
const fromRelay = (data: unknown, origin = "http://192.168.4.1") =>
  window.dispatchEvent(new MessageEvent("message", { data, origin }));

function fakePopup() {
  const popup = { closed: false, postMessage: vi.fn(), close: vi.fn(() => { popup.closed = true; }) };
  const open = vi.spyOn(window, "open").mockImplementation(() => popup as unknown as Window);
  return { popup, open };
}

describe("RelayTransport", () => {
  it("opens the relay with our origin, forwards data both ways and filters foreign messages", async () => {
    const { popup, open } = fakePopup();
    const t = new RelayTransport(RELAY);
    const got: number[][] = [];
    const closed = vi.fn();
    t.onData = (d) => got.push([...d]);
    t.onClose = closed;
    const p = t.connect();
    const url = new URL(open.mock.calls[0]![0] as string);
    expect(url.searchParams.get("origin")).toBe(location.origin);

    fromRelay({ astrostm: "relay", type: "open" }, "https://evil.example"); // wrong origin
    fromRelay("not an object");
    fromRelay({ astrostm: "other", type: "open" });
    fromRelay({ astrostm: "relay", type: "open" });
    await p;

    fromRelay({ astrostm: "relay", type: "data", bytes: new Uint8Array([1, 2]).buffer });
    fromRelay({ astrostm: "relay", type: "data", bytes: "not a buffer" });
    fromRelay({ astrostm: "relay", type: "unknown" });
    expect(got).toEqual([[1, 2]]);

    await t.send(new Uint8Array([7]));
    expect(popup.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ astrostm: "app", type: "data" }), "http://192.168.4.1", [expect.any(ArrayBuffer)]);

    fromRelay({ astrostm: "relay", type: "close", reason: "ws 1006" });
    fromRelay({ astrostm: "relay", type: "close" });
    expect(closed.mock.calls).toEqual([["relay: ws 1006"], ["relay: closed"]]);

    await t.close();
    expect(popup.close).toHaveBeenCalled();
    await expect(t.send(new Uint8Array(1))).rejects.toThrow("relay window closed");
  });

  it("fails when the popup is blocked, times out, and rejects send before connect", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    await expect(new RelayTransport(RELAY).connect()).rejects.toThrow("popup blocked");

    vi.useFakeTimers();
    try {
      fakePopup();
      const p = new RelayTransport(RELAY).connect();
      vi.advanceTimersByTime(15001);
      await expect(p).rejects.toThrow("relay did not answer");
    } finally {
      vi.useRealTimers();
    }
    await expect(new RelayTransport(RELAY).send(new Uint8Array(1))).rejects.toThrow("relay window closed");
    await expect(new RelayTransport(RELAY).close()).resolves.toBeUndefined();
  });
});
