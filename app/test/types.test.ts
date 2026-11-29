import { describe, expect, it, vi } from "vitest";
import { BaseTransport, support } from "../src/transports/types.js";

class Dummy extends BaseTransport {
  readonly name = "dummy";
  async connect() {}
  async send() {}
  async close() {}
}

describe("support()", () => {
  it("reports missing APIs", () => {
    expect(support()).toMatchObject({ webBluetooth: false, webUsb: false, webSerial: false, webSocket: true });
  });
  it("reports present APIs", () => {
    vi.stubGlobal("navigator", { ...navigator, bluetooth: {}, usb: {}, serial: {} });
    expect(support()).toMatchObject({ webBluetooth: true, webUsb: true, webSerial: true });
  });
  it("reports missing WebSocket", () => {
    vi.stubGlobal("WebSocket", undefined);
    expect(support().webSocket).toBe(false);
  });
});

describe("BaseTransport", () => {
  it("has no-op default callbacks", () => {
    const d = new Dummy();
    expect(() => { d.onData(new Uint8Array()); d.onClose("x"); }).not.toThrow();
  });
});
