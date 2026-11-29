import { SimBox, type SimBoxOptions } from "@astrostm/sim";
import { BaseTransport } from "./types.js";

/** In-browser simulated box (no hardware): real protocol bytes, simulated latency and motion. */
export class SimTransport extends BaseTransport {
  readonly name = "Simulator";
  readonly box: SimBox;
  private timer?: ReturnType<typeof setInterval>;

  constructor(opts: Partial<SimBoxOptions> = {}, private latencyMs = 15, private tickMs = 50) {
    super();
    this.box = new SimBox(opts);
  }

  async connect() {
    this.box.onSend = (d) => setTimeout(() => this.onData(d), this.latencyMs);
    this.timer = setInterval(() => this.box.step(this.tickMs / 1000), this.tickMs);
  }

  async send(data: Uint8Array) {
    if (!this.timer) throw new Error("not connected");
    const copy = data.slice();
    setTimeout(() => this.box.receive(copy), this.latencyMs);
  }

  async close() {
    clearInterval(this.timer);
    this.timer = undefined;
  }
}
