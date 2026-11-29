import { BLE_RX_UUID, BLE_SERVICE_UUID, BLE_TX_UUID } from "@astrostm/protocol";
import { describe, expect, it, vi } from "vitest";
import { BleTransport } from "../src/transports/ble.js";

function fakeBluetooth(opts: { withoutResponse?: boolean; failBigWrites?: boolean; failAll?: boolean } = {}) {
  const writes: Uint8Array[] = [];
  const tx = new EventTarget() as EventTarget & { value?: DataView; startNotifications: () => Promise<unknown> };
  tx.startNotifications = vi.fn(async () => tx);
  const write = vi.fn(async (d: Uint8Array) => {
    if (opts.failAll || (opts.failBigWrites && d.length > 20)) throw new Error("GATT write failed");
    writes.push(d);
  });
  const rx = { writeValue: write, ...(opts.withoutResponse === false ? {} : { writeValueWithoutResponse: write }) };
  const gatt = {
    connected: true,
    connect: vi.fn(async () => gatt),
    disconnect: vi.fn(),
    getPrimaryService: vi.fn(async (u: string) => {
      expect(u).toBe(BLE_SERVICE_UUID);
      return { getCharacteristic: async (c: string) => (c === BLE_RX_UUID ? rx : c === BLE_TX_UUID ? tx : null) };
    }),
  };
  const device = Object.assign(new EventTarget(), { name: "astrostm-1234", gatt });
  const requestDevice = vi.fn(async () => device);
  vi.stubGlobal("navigator", { ...navigator, bluetooth: { requestDevice } });
  return { writes, tx, rx, gatt, device, requestDevice };
}

describe("BleTransport", () => {
  it("connects, receives notifications, chunks writes and closes", async () => {
    const f = fakeBluetooth();
    const t = new BleTransport();
    const got: number[][] = [];
    t.onData = (d) => got.push([...d]);
    await t.connect();
    expect(f.requestDevice.mock.calls[0]![0]).toMatchObject({ optionalServices: [BLE_SERVICE_UUID] });

    const buf = new Uint8Array([9, 1, 2, 3, 9]).buffer;
    f.tx.value = new DataView(buf, 1, 3);
    f.tx.dispatchEvent(new Event("characteristicvaluechanged"));
    expect(got).toEqual([[1, 2, 3]]);

    await t.send(new Uint8Array(400).fill(5));
    expect(f.writes.map((w) => w.length)).toEqual([180, 180, 40]);

    const closed = vi.fn();
    t.onClose = closed;
    f.device.dispatchEvent(new Event("gattserverdisconnected"));
    expect(closed).toHaveBeenCalledWith("BLE disconnected");
    await t.close();
    expect(f.gatt.disconnect).toHaveBeenCalled();
  });

  it("uses writeValue when write-without-response is unavailable", async () => {
    const f = fakeBluetooth({ withoutResponse: false });
    const t = new BleTransport();
    await t.connect();
    await t.send(new Uint8Array(10));
    expect(f.writes.length).toBe(1);
  });

  it("falls back to 20-byte chunks when large writes fail, then rethrows if that fails too", async () => {
    const f = fakeBluetooth({ failBigWrites: true });
    const t = new BleTransport();
    await t.connect();
    await t.send(new Uint8Array(50).fill(1));
    expect(f.writes.map((w) => w.length)).toEqual([20, 20, 10]);
    expect(t.chunk).toBe(20);

    const g = fakeBluetooth({ failAll: true });
    const u = new BleTransport();
    await u.connect();
    await expect(u.send(new Uint8Array(30))).rejects.toThrow("GATT write failed");
    expect(g.writes.length).toBe(0);
  });

  it("rejects send before connect and tolerates close before connect", async () => {
    const t = new BleTransport();
    await expect(t.send(new Uint8Array(1))).rejects.toThrow("not connected");
    await expect(t.close()).resolves.toBeUndefined();
  });
});
