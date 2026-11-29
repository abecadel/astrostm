import { describe, expect, it, vi } from "vitest";
import { WebSerialTransport, type SerialPortLike } from "../src/transports/webserial.js";
import { flush } from "./helpers.js";

function fakeSerial(source: UnderlyingDefaultSource<Uint8Array>) {
  const written: Uint8Array[] = [];
  const port: SerialPortLike & { open: ReturnType<typeof vi.fn>; close: ReturnType<typeof vi.fn> } = {
    open: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    readable: new ReadableStream<Uint8Array>(source),
    writable: new WritableStream<Uint8Array>({ write: (c) => { written.push(c); } }),
  };
  vi.stubGlobal("navigator", { ...navigator, serial: { requestPort: vi.fn(async () => port) } });
  return { port, written };
}

describe("WebSerialTransport", () => {
  it("opens at the requested baud, reads until the stream ends, and writes", async () => {
    const f = fakeSerial({ start(c) { c.enqueue(new Uint8Array([1, 2])); c.close(); } });
    const t = new WebSerialTransport(9600);
    const got: number[][] = [];
    const closed = vi.fn();
    t.onData = (d) => got.push([...d]);
    t.onClose = closed;
    await t.connect();
    await flush();
    expect(f.port.open).toHaveBeenCalledWith({ baudRate: 9600 });
    expect(got).toEqual([[1, 2]]);
    expect(closed).toHaveBeenCalledWith("serial stream ended");
    await t.send(new Uint8Array([3]));
    expect(f.written).toEqual([new Uint8Array([3])]);
    await t.close();
    expect(f.port.close).toHaveBeenCalled();
  });

  it("reports read errors", async () => {
    fakeSerial({ start(c) { c.error(new Error("unplugged")); } });
    const t = new WebSerialTransport();
    const closed = vi.fn();
    t.onClose = closed;
    await t.connect();
    await flush();
    expect(closed).toHaveBeenCalledWith("serial read ended: unplugged");
  });

  it("rejects send before connect and tolerates close before connect / close errors", async () => {
    const t = new WebSerialTransport();
    await expect(t.send(new Uint8Array(1))).rejects.toThrow("not connected");
    await expect(t.close()).resolves.toBeUndefined();

    const f = fakeSerial({ pull() { return new Promise(() => {}); } });
    f.port.close.mockRejectedValue(new Error("busy"));
    const u = new WebSerialTransport();
    await u.connect();
    await expect(u.close()).resolves.toBeUndefined();
  });
});
