/** A byte pipe to the astrostm box. Framing (COBS+CRC) is layered on top, identical for every transport. */
export interface Transport {
  readonly name: string;
  connect(): Promise<void>;
  send(data: Uint8Array): Promise<void>;
  close(): Promise<void>;
  onData: (data: Uint8Array) => void;
  onClose: (reason: string) => void;
}

export abstract class BaseTransport implements Transport {
  abstract readonly name: string;
  onData: (data: Uint8Array) => void = () => {};
  onClose: (reason: string) => void = () => {};
  abstract connect(): Promise<void>;
  abstract send(data: Uint8Array): Promise<void>;
  abstract close(): Promise<void>;
}

export function support() {
  const n = navigator as Navigator & { bluetooth?: unknown; usb?: unknown; serial?: unknown };
  return {
    webBluetooth: !!n.bluetooth,
    webUsb: !!n.usb,
    webSerial: !!n.serial,
    webSocket: typeof WebSocket !== "undefined",
    secureContext: window.isSecureContext,
  };
}
