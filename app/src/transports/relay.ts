import { BaseTransport } from "./types.js";

/**
 * iOS fallback: open a tiny relay page served by the box over plain HTTP
 * (http://192.168.4.1/relay.html). The relay owns a same-origin ws:// connection
 * and forwards bytes to us with postMessage (cross-scheme postMessage is allowed;
 * both sides check origins). Our page must NOT be cross-origin isolated (COOP
 * would drop window.opener).
 */
export class RelayTransport extends BaseTransport {
  readonly name = "Wi-Fi relay popup";
  private win: Window | null = null;
  private relayOrigin: string;
  private handler = (e: MessageEvent) => {
    if (e.origin !== this.relayOrigin || typeof e.data !== "object" || e.data?.astrostm !== "relay") return;
    if (e.data.type === "data" && e.data.bytes instanceof ArrayBuffer) this.onData(new Uint8Array(e.data.bytes));
    else if (e.data.type === "open") this.opened?.();
    else if (e.data.type === "close") this.onClose(`relay: ${e.data.reason ?? "closed"}`);
  };
  private opened?: () => void;

  constructor(public relayUrl: string) {
    super();
    this.relayOrigin = new URL(relayUrl).origin;
  }

  connect() {
    window.addEventListener("message", this.handler);
    const url = new URL(this.relayUrl);
    url.searchParams.set("origin", location.origin);
    this.win = window.open(url.toString(), "astrostm-relay");
    if (!this.win) return Promise.reject(new Error("popup blocked — allow popups for this site"));
    return new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("relay did not answer within 15 s (on the box's Wi-Fi?)")), 15000);
      this.opened = () => { clearTimeout(t); resolve(); };
    });
  }

  async send(data: Uint8Array) {
    if (!this.win || this.win.closed) throw new Error("relay window closed");
    const buf = data.slice().buffer;
    this.win.postMessage({ astrostm: "app", type: "data", bytes: buf }, this.relayOrigin, [buf]);
  }

  async close() {
    window.removeEventListener("message", this.handler);
    this.win?.close();
  }
}
