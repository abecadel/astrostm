import { BaseTransport } from "./types.js";

/* Minimal Web Serial typings. */
export interface SerialPortLike {
  open(o: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

/** Web Serial (desktop Chrome/Edge; Android only for some devices). Talks to a CDC-ACM port. */
export class WebSerialTransport extends BaseTransport {
  readonly name = "Web Serial";
  private port?: SerialPortLike;
  private reader?: ReadableStreamDefaultReader<Uint8Array>;

  constructor(private baudRate = 115200) { super(); }

  async connect() {
    const serial = (navigator as unknown as { serial: { requestPort(): Promise<SerialPortLike> } }).serial;
    this.port = await serial.requestPort();
    await this.port.open({ baudRate: this.baudRate });
    void this.readLoop(this.port.readable!);
  }

  private async readLoop(readable: ReadableStream<Uint8Array>) {
    const reader = (this.reader = readable.getReader());
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        this.onData(value);
      }
      this.onClose("serial stream ended");
    } catch (e) {
      this.onClose(`serial read ended: ${(e as Error).message}`);
    } finally {
      reader.releaseLock();
    }
  }

  async send(data: Uint8Array) {
    const w = this.port?.writable?.getWriter();
    if (!w) throw new Error("not connected");
    try { await w.write(data); } finally { w.releaseLock(); }
  }

  async close() {
    await this.reader?.cancel().catch(() => {});
    await this.port?.close().catch(() => {});
  }
}
