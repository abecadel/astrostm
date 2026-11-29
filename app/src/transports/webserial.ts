import { BaseTransport } from "./types.js";

/* Minimal Web Serial typings. */
interface Port {
  open(o: { baudRate: number }): Promise<void>; close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null; writable: WritableStream<Uint8Array> | null;
}

/** Web Serial (desktop Chrome/Edge; Android only for some devices). Talks to a CDC-ACM port. */
export class WebSerialTransport extends BaseTransport {
  readonly name = "Web Serial";
  private port?: Port;
  private reader?: ReadableStreamDefaultReader<Uint8Array>;

  constructor(private baudRate = 115200) { super(); }

  async connect() {
    const serial = (navigator as unknown as { serial: { requestPort(): Promise<Port> } }).serial;
    this.port = await serial.requestPort();
    await this.port.open({ baudRate: this.baudRate });
    this.readLoop();
  }

  private async readLoop() {
    while (this.port?.readable) {
      this.reader = this.port.readable.getReader();
      try {
        for (;;) {
          const { value, done } = await this.reader.read();
          if (done) break;
          if (value) this.onData(value);
        }
      } catch (e) {
        this.onClose(`serial read ended: ${(e as Error).message}`);
        break;
      } finally {
        this.reader.releaseLock();
      }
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
