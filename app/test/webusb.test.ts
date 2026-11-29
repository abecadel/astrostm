import { describe, expect, it, vi } from "vitest";
import { WebUsbTransport } from "../src/transports/webusb.js";
import { flush } from "./helpers.js";

const bulk = (dir: "in" | "out", n: number) => ({ direction: dir, type: "bulk", endpointNumber: n, packetSize: 64 });

function fakeUsb(interfaces: unknown[], opts: { configured?: boolean; reads?: (DataView | undefined)[]; failControl?: boolean } = {}) {
  const reads = [...(opts.reads ?? [])];
  const out: Uint8Array[] = [];
  const control: unknown[] = [];
  const dev = {
    vendorId: 0x303a, productId: 0x1001,
    configuration: opts.configured === false ? null : { interfaces },
    open: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    selectConfiguration: vi.fn(async () => { dev.configuration = { interfaces }; }),
    claimInterface: vi.fn(async () => {}),
    controlTransferOut: vi.fn(async (setup: unknown) => { control.push(setup); if (opts.failControl) throw new Error("stall"); }),
    transferIn: vi.fn(async () => {
      if (reads.length) return { status: "ok", data: reads.shift() };
      throw new Error("device lost");
    }),
    transferOut: vi.fn(async (_ep: number, d: Uint8Array) => { out.push(d); }),
  };
  vi.stubGlobal("navigator", { ...navigator, usb: { requestDevice: vi.fn(async () => dev) } });
  return { dev, out, control };
}

const cdc = [
  { interfaceNumber: 0, alternate: { interfaceClass: 0x02, endpoints: [] } },
  { interfaceNumber: 1, alternate: { interfaceClass: 0x0a, endpoints: [bulk("in", 2), bulk("out", 3)] } },
];

describe("WebUsbTransport", () => {
  it("opens a CDC device, sets line state (DTR only), reads and writes", async () => {
    const view = new DataView(new Uint8Array([0, 7, 8, 0]).buffer, 1, 2);
    const f = fakeUsb(cdc, { reads: [view, undefined, new DataView(new ArrayBuffer(0))] });
    const t = new WebUsbTransport();
    const got: number[][] = [];
    const closed = vi.fn();
    t.onData = (d) => got.push([...d]);
    t.onClose = closed;
    await t.connect();
    await flush();
    await flush();
    expect(got).toEqual([[7, 8]]);
    expect(closed).toHaveBeenCalledWith("USB read ended: device lost");
    expect(f.control).toEqual([
      expect.objectContaining({ request: 0x20, index: 0 }),
      expect.objectContaining({ request: 0x22, value: 0x01, index: 0 }),
    ]);
    expect(f.dev.claimInterface.mock.calls.map((c) => c[0])).toEqual([0, 1]);
    await t.send(new Uint8Array([1, 2]));
    expect(f.out[0]).toEqual(new Uint8Array([1, 2]));
    await t.close();
    expect(f.dev.close).toHaveBeenCalled();
  });

  it("selects a configuration, prefers a vendor interface and ignores control stalls", async () => {
    const vendor = { interfaceNumber: 2, alternate: { interfaceClass: 0xff, endpoints: [bulk("out", 5), bulk("in", 4)] } };
    const f = fakeUsb([...cdc, vendor], { configured: false, failControl: true });
    const t = new WebUsbTransport();
    await t.connect();
    expect(f.dev.selectConfiguration).toHaveBeenCalledWith(1);
    expect(f.control).toEqual([]); // vendor interface: no CDC line setup
    await t.send(new Uint8Array([9]));
    expect(f.dev.transferOut).toHaveBeenCalledWith(5, expect.any(Uint8Array));
    await t.close();
  });

  it("CDC data without a comm interface skips line setup; control stalls are ignored", async () => {
    fakeUsb([cdc[1]]);
    const t = new WebUsbTransport();
    await t.connect();
    await t.close();
    const g = fakeUsb(cdc, { failControl: true });
    const u = new WebUsbTransport();
    await u.connect();
    expect(g.control.length).toBe(2);
    await u.close();
  });

  it("ignores a vendor interface without bulk endpoints and errors when no data interface exists", async () => {
    fakeUsb([{ interfaceNumber: 0, alternate: { interfaceClass: 0xff, endpoints: [] } }]);
    await expect(new WebUsbTransport().connect()).rejects.toThrow("no bulk data interface");
  });

  it("rejects send before connect and tolerates close before connect", async () => {
    const t = new WebUsbTransport();
    await expect(t.send(new Uint8Array(1))).rejects.toThrow("not connected");
    await expect(t.close()).resolves.toBeUndefined();
  });

  it("stops the read loop quietly after close", async () => {
    let release!: (v: unknown) => void;
    const f = fakeUsb(cdc);
    f.dev.transferIn.mockImplementationOnce(() => new Promise((r) => (release = r)));
    const t = new WebUsbTransport();
    const closed = vi.fn();
    t.onClose = closed;
    await t.connect();
    await t.close();
    release({ status: "ok", data: new DataView(new Uint8Array([1]).buffer) });
    await flush();
    expect(closed).not.toHaveBeenCalled();
  });
});
