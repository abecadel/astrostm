/**
 * Browser-side fakes for device APIs Playwright can't provide (Web Bluetooth,
 * WebUSB, Web Serial). Each one is an echo device like the link-test firmware.
 * Injected with page.addInitScript(installDeviceMocks).
 */
export interface MockOptions {
  /** Device never answers (tests "no replies"). */
  mute?: boolean;
  /** Device sends a corrupt frame before each echo (tests frame-error logging). */
  noisy?: boolean;
  /** BLE writes larger than 20 bytes fail (tests the minimum-MTU fallback). */
  bleMinMtu?: boolean;
}

export function installDeviceMocks(opts: MockOptions = {}) {
  const later = (fn: () => void) => setTimeout(fn, 1);
  const NOISE = new Uint8Array([3, 0x55, 0x66, 0]); // decodes, but too short / bad CRC → frame error

  // ---- Web Bluetooth: astrostm GATT service with RX write → TX notify echo ----
  const tx = new EventTarget() as EventTarget & { value?: DataView; startNotifications(): Promise<unknown> };
  tx.startNotifications = async () => tx;
  const notify = (bytes: Uint8Array) =>
    later(() => { tx.value = new DataView(bytes.slice().buffer); tx.dispatchEvent(new Event("characteristicvaluechanged")); });
  const echo = async (d: BufferSource) => {
    const bytes = new Uint8Array(d instanceof ArrayBuffer ? d : (d as ArrayBufferView).buffer.slice(0));
    if (opts.bleMinMtu && bytes.length > 20) throw new Error("GATT operation failed: value too long");
    if (opts.mute) return;
    if (opts.noisy) notify(NOISE);
    notify(bytes);
  };
  const rx = { writeValue: echo, writeValueWithoutResponse: echo };
  const gatt = {
    connected: true,
    connect: async () => gatt,
    disconnect() {},
    getPrimaryService: async () => ({ getCharacteristic: async (u: string) => (u.startsWith("a5700002") ? rx : tx) }),
  };
  const btDevice = Object.assign(new EventTarget(), { name: "astrostm-E2E", gatt });
  Object.defineProperty(navigator, "bluetooth", { configurable: true, value: { requestDevice: async () => btDevice } });

  // ---- WebUSB: CDC-ACM device (like ESP32-C3 USB-Serial-JTAG) echoing bulk OUT → IN ----
  const queue: Uint8Array[] = [];
  let waiting: ((d: Uint8Array) => void) | null = null;
  const usbDevice = {
    vendorId: 0x303a, productId: 0x1001, productName: "E2E CDC",
    configuration: {
      interfaces: [
        { interfaceNumber: 0, alternate: { interfaceClass: 0x02, endpoints: [] } },
        { interfaceNumber: 1, alternate: { interfaceClass: 0x0a, endpoints: [
          { direction: "in", type: "bulk", endpointNumber: 2, packetSize: 64 },
          { direction: "out", type: "bulk", endpointNumber: 3, packetSize: 64 },
        ] } },
      ],
    },
    open: async () => {}, close: async () => {}, selectConfiguration: async () => {},
    claimInterface: async () => {}, controlTransferOut: async () => ({ status: "ok" }),
    transferOut: async (_ep: number, d: Uint8Array) => {
      const copy = d.slice();
      if (waiting) { const w = waiting; waiting = null; w(copy); } else queue.push(copy);
      return { status: "ok" };
    },
    transferIn: async () => {
      const d = queue.shift() ?? (await new Promise<Uint8Array>((r) => (waiting = r)));
      return { status: "ok", data: new DataView(d.buffer) };
    },
  };
  Object.defineProperty(navigator, "usb", { configurable: true, value: { requestDevice: async () => usbDevice } });

  // ---- Web Serial: port whose writable feeds its readable ----
  let ctrl!: ReadableStreamDefaultController<Uint8Array>;
  const port = {
    open: async () => {}, close: async () => {},
    readable: new ReadableStream<Uint8Array>({ start: (c) => { ctrl = c; } }),
    writable: new WritableStream<Uint8Array>({ write: (chunk) => { later(() => ctrl.enqueue(chunk.slice())); } }),
  };
  Object.defineProperty(navigator, "serial", { configurable: true, value: { requestPort: async () => port } });
}
