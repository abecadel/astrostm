import { decodeMessage, encodeMessage, FrameDecoder, type Message } from "@astrostm/protocol";
import type { Transport } from "./transports/types.js";

export class MountError extends Error {}

/** Request/response client for the astrostm box over any Transport. One reply per request, matched by seq. */
export class MountClient {
  private seq = 0;
  private pending = new Map<number, { resolve: (m: Message) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  private decoder = new FrameDecoder((f) => {
    const p = this.pending.get(f.seq);
    if (!p) return; // late or unsolicited
    this.pending.delete(f.seq);
    clearTimeout(p.timer);
    try {
      p.resolve(decodeMessage(f));
    } catch (e) {
      p.reject(e as Error);
    }
  });

  constructor(readonly transport: Transport, private timeoutMs = 1500) {
    transport.onData = (d) => this.decoder.push(d);
  }

  request(m: Message): Promise<Message> {
    const seq = (this.seq = (this.seq + 1) & 0xff);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(seq);
        reject(new MountError(`no reply to ${m.type} within ${this.timeoutMs} ms`));
      }, this.timeoutMs);
      this.pending.set(seq, { resolve, reject, timer });
      this.transport.send(encodeMessage(seq, m)).catch((e: Error) => {
        clearTimeout(timer);
        this.pending.delete(seq);
        reject(e);
      });
    });
  }

  /** Send and require an Ack; a Nack becomes a MountError with the box's reason. */
  async command(m: Message): Promise<void> {
    const r = await this.request(m);
    if (r.type === "nack") throw new MountError(r.reason);
    if (r.type !== "ack") throw new MountError(`unexpected reply ${r.type} to ${m.type}`);
  }

  async status() {
    const r = await this.request({ type: "getStatus" });
    if (r.type !== "status") throw new MountError(`unexpected reply ${r.type} to getStatus`);
    return r;
  }

  async info() {
    const r = await this.request({ type: "hello" });
    if (r.type !== "info") throw new MountError(`unexpected reply ${r.type} to hello`);
    return r;
  }

  close(): void {
    for (const [, p] of this.pending) { clearTimeout(p.timer); p.reject(new MountError("connection closed")); }
    this.pending.clear();
  }
}
