import { USB_VENDOR_IDS } from "@astrostm/protocol";
import { BaseTransport } from "./types.js";

/* Minimal WebUSB typings. */
interface Ep { direction: "in" | "out"; type: string; endpointNumber: number; packetSize: number }
interface Alt { interfaceClass: number; endpoints: Ep[] }
interface Iface { interfaceNumber: number; alternate: Alt }
interface UsbDevice {
  productName?: string; vendorId: number; productId: number;
  configuration: { interfaces: Iface[] } | null;
  open(): Promise<void>; close(): Promise<void>; selectConfiguration(n: number): Promise<void>;
  claimInterface(n: number): Promise<void>;
  controlTransferOut(setup: object, data?: BufferSource): Promise<unknown>;
  transferIn(ep: number, len: number): Promise<{ data?: DataView; status: string }>;
  transferOut(ep: number, data: Uint8Array): Promise<unknown>;
}

const CDC_COMM = 0x02, CDC_DATA = 0x0a, VENDOR = 0xff;

/**
 * WebUSB to a CDC-ACM data interface (ESP32-C3 USB-Serial-JTAG, STM32 TinyUSB CDC) or
 * a vendor bulk interface (future STM32 WebUSB interface). Android Chrome + desktop Chrome.
 */
export class WebUsbTransport extends BaseTransport {
  readonly name = "WebUSB";
  private dev?: UsbDevice;
  private epIn = 0;
  private epOut = 0;
  private reading = false;

  async connect() {
    const usb = (navigator as unknown as { usb: { requestDevice(o: unknown): Promise<UsbDevice> } }).usb;
    this.dev = await usb.requestDevice({ filters: USB_VENDOR_IDS.map((vendorId) => ({ vendorId })) });
    const d = this.dev;
    await d.open();
    if (!d.configuration) await d.selectConfiguration(1);
    const ifaces = d.configuration!.interfaces;
    // Prefer a vendor interface (WebUSB), else CDC data.
    const data =
      ifaces.find((i) => i.alternate.interfaceClass === VENDOR && i.alternate.endpoints.some((e) => e.type === "bulk")) ??
      ifaces.find((i) => i.alternate.interfaceClass === CDC_DATA);
    if (!data) throw new Error("no bulk data interface found on this device");
    const comm = ifaces.find((i) => i.alternate.interfaceClass === CDC_COMM);
    if (comm && data.alternate.interfaceClass === CDC_DATA) {
      await d.claimInterface(comm.interfaceNumber);
      // SET_LINE_CODING 115200 8N1, then SET_CONTROL_LINE_STATE with DTR only
      // (DTR without RTS avoids triggering the ESP32 auto-reset sequence).
      const lc = new Uint8Array([0x00, 0xc2, 0x01, 0x00, 0, 0, 8]);
      await d.controlTransferOut({ requestType: "class", recipient: "interface", request: 0x20, value: 0, index: comm.interfaceNumber }, lc).catch(() => {});
      await d.controlTransferOut({ requestType: "class", recipient: "interface", request: 0x22, value: 0x01, index: comm.interfaceNumber }).catch(() => {});
    }
    await d.claimInterface(data.interfaceNumber);
    this.epIn = data.alternate.endpoints.find((e) => e.direction === "in" && e.type === "bulk")!.endpointNumber;
    this.epOut = data.alternate.endpoints.find((e) => e.direction === "out" && e.type === "bulk")!.endpointNumber;
    this.readLoop();
  }

  private async readLoop() {
    this.reading = true;
    while (this.reading && this.dev) {
      try {
        const r = await this.dev.transferIn(this.epIn, 512);
        if (r.data && r.data.byteLength) this.onData(new Uint8Array(r.data.buffer.slice(r.data.byteOffset, r.data.byteOffset + r.data.byteLength)));
      } catch (e) {
        this.reading = false;
        this.onClose(`USB read ended: ${(e as Error).message}`);
      }
    }
  }

  async send(data: Uint8Array) {
    if (!this.dev) throw new Error("not connected");
    await this.dev.transferOut(this.epOut, data.slice());
  }

  async close() {
    this.reading = false;
    await this.dev?.close().catch(() => {});
  }
}
