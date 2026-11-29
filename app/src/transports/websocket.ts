import { BaseTransport } from "./types.js";

/**
 * WebSocket to the box's ESP32 (ws://192.168.4.1:81/).
 * From an HTTPS page this works in Chrome 142+ thanks to Local Network Access
 * (private IP literal or *.local; user grants a one-time permission). Blocked as
 * mixed content on iOS Safari — use RelayTransport there.
 */
export class WebSocketTransport extends BaseTransport {
  readonly name = "Wi-Fi WebSocket";
  private ws?: WebSocket;
  constructor(public url: string) { super(); }

  connect() {
    return new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(this.url);
      ws.binaryType = "arraybuffer";
      ws.onopen = () => resolve();
      ws.onerror = () => reject(new Error(`WebSocket error (${this.url}). Mixed content / local-network permission?`));
      ws.onclose = (e) => this.onClose(`WebSocket closed (${e.code})`);
      ws.onmessage = (e) => {
        if (e.data instanceof ArrayBuffer) this.onData(new Uint8Array(e.data));
      };
      this.ws = ws;
    });
  }

  async send(data: Uint8Array) {
    if (this.ws?.readyState !== WebSocket.OPEN) throw new Error("not connected");
    this.ws.send(data);
  }

  async close() { this.ws?.close(); }
}
