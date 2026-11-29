import { BLE_NAME_PREFIX, BLE_RX_UUID, BLE_SERVICE_UUID, BLE_TX_UUID } from "@astrostm/protocol";
import { BaseTransport } from "./types.js";

/* Minimal Web Bluetooth typings (not in TS DOM lib). */
interface Char extends EventTarget {
  value?: DataView;
  writeValueWithoutResponse?(d: BufferSource): Promise<void>;
  writeValue(d: BufferSource): Promise<void>;
  startNotifications(): Promise<Char>;
}
interface Gatt { connected: boolean; connect(): Promise<Gatt>; disconnect(): void; getPrimaryService(u: string): Promise<{ getCharacteristic(u: string): Promise<Char> }> }
interface BtDevice extends EventTarget { name?: string; gatt?: Gatt }

/** Web Bluetooth (Chrome Android/desktop; iOS only via WebBLE extension or Bluefy). */
export class BleTransport extends BaseTransport {
  readonly name = "Web Bluetooth";
  private device?: BtDevice;
  private rx?: Char;
  /** Conservative chunk size: page can't negotiate MTU; 20 B always works, OS usually allows more. */
  chunk = 180;

  async connect() {
    const bt = (navigator as unknown as { bluetooth: { requestDevice(o: unknown): Promise<BtDevice> } }).bluetooth;
    this.device = await bt.requestDevice({
      filters: [{ services: [BLE_SERVICE_UUID] }, { namePrefix: BLE_NAME_PREFIX }],
      optionalServices: [BLE_SERVICE_UUID],
    });
    this.device.addEventListener("gattserverdisconnected", () => this.onClose("BLE disconnected"));
    const server = await this.device.gatt!.connect();
    const svc = await server.getPrimaryService(BLE_SERVICE_UUID);
    this.rx = await svc.getCharacteristic(BLE_RX_UUID);
    const tx = await svc.getCharacteristic(BLE_TX_UUID);
    tx.addEventListener("characteristicvaluechanged", (ev) => {
      const v = (ev.target as Char).value!;
      this.onData(new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)));
    });
    await tx.startNotifications();
  }

  async send(data: Uint8Array) {
    if (!this.rx) throw new Error("not connected");
    for (let i = 0; i < data.length; i += this.chunk) {
      const part = data.slice(i, i + this.chunk);
      try {
        if (this.rx.writeValueWithoutResponse) await this.rx.writeValueWithoutResponse(part);
        else await this.rx.writeValue(part);
      } catch (e) {
        if (this.chunk > 20) { this.chunk = 20; i -= this.chunk; continue; } // fall back to minimum MTU
        throw e;
      }
    }
  }

  async close() {
    this.device?.gatt?.disconnect();
  }
}
