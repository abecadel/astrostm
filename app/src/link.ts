import { encodeFrame, FrameDecoder, MsgType, type Frame } from "@astrostm/protocol";
import { $, initNightMode, logTo } from "./ui.js";
import { BleTransport } from "./transports/ble.js";
import { RelayTransport } from "./transports/relay.js";
import { support, type Transport } from "./transports/types.js";
import { WebSerialTransport } from "./transports/webserial.js";
import { WebSocketTransport } from "./transports/websocket.js";
import { WebUsbTransport } from "./transports/webusb.js";

export interface LinkTiming {
  pingCount: number;
  pingIntervalMs: number;
  settleMs: number;
  burstFrames: number;
  burstTimeoutMs: number;
}
export const DEFAULT_TIMING: LinkTiming = { pingCount: 20, pingIntervalMs: 100, settleMs: 1000, burstFrames: 50, burstTimeoutMs: 15000 };

/** Percentile of a non-empty sample (nearest-rank). */
export function percentile(a: number[], p: number): number {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))]!;
}

export function makeTransport(kind: string, wsUrl: string, relayUrl: string): Transport {
  switch (kind) {
    case "ble": return new BleTransport();
    case "usb": return new WebUsbTransport();
    case "serial": return new WebSerialTransport();
    case "ws": return new WebSocketTransport(wsUrl);
    case "relay": return new RelayTransport(relayUrl);
    default: throw new Error(`unknown transport ${kind}`);
  }
}

export interface LinkPage {
  connect(kind: string): Promise<void>;
  disconnect(): Promise<void>;
  ping(): Promise<string>;
  burst(): Promise<string>;
  readonly transport: Transport | null;
}

export function initLinkPage(timing: LinkTiming = DEFAULT_TIMING): LinkPage {
  initNightMode();
  const log = logTo($("#log"));
  const status = $("#status");
  const stats = $("#stats");
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const sup = support();
  $("#support").innerHTML =
    Object.entries(sup).map(([k, v]) => `<span class="${v ? "ok" : "bad"}">${v ? "✓" : "✗"} ${k}</span>`).join(" &nbsp; ") +
    (/iPhone|iPad/.test(navigator.userAgent)
      ? `<p class="muted">iOS: Bluetooth/USB aren't available in Safari. Use the Wi-Fi relay, or the WebBLE extension / Bluefy browser.</p>`
      : "");

  let transport: Transport | null = null;
  const pending = new Map<number, number>(); // seq -> sent time
  let seq = 0;
  let rtts: number[] = [];
  let echoedBytes = 0;

  const decoder = new FrameDecoder(
    (f: Frame) => {
      const t0 = pending.get(f.seq);
      if (t0 !== undefined) {
        pending.delete(f.seq);
        rtts.push(performance.now() - t0);
      }
      echoedBytes += f.payload.length;
    },
    (e) => log(`frame error: ${e.message}`),
  );

  function setConnected(t: Transport | null) {
    transport = t;
    status.textContent = t ? `connected via ${t.name}` : "disconnected";
    status.className = t ? "ok" : "";
    for (const id of ["#ping", "#burst", "#disconnect"]) $<HTMLButtonElement>(id).disabled = !t;
  }

  async function connect(kind: string) {
    await transport?.close();
    const t = makeTransport(kind, $<HTMLInputElement>("#wsurl").value, $<HTMLInputElement>("#relayurl").value);
    t.onData = (d) => decoder.push(d);
    t.onClose = (r) => { log(r); setConnected(null); };
    status.textContent = `connecting via ${t.name}…`;
    try {
      await t.connect();
      setConnected(t);
      log(`connected: ${t.name}`);
    } catch (e) {
      log(`connect failed (${t.name}): ${(e as Error).message}`);
      setConnected(null);
    }
  }

  async function disconnect() {
    await transport?.close();
    setConnected(null);
  }

  async function report(msg: string) {
    stats.textContent = msg;
    log(msg);
    return msg;
  }

  async function ping(): Promise<string> {
    const t = transport;
    if (!t) return report("not connected");
    rtts = [];
    pending.clear();
    for (let i = 0; i < timing.pingCount; i++) {
      seq = (seq + 1) & 0xff;
      pending.set(seq, performance.now());
      await t.send(encodeFrame({ seq, type: MsgType.Ping, payload: new Uint8Array([i & 0xff]) }));
      await sleep(timing.pingIntervalMs);
    }
    await sleep(timing.settleMs);
    const lost = pending.size, n = timing.pingCount;
    return report(rtts.length
      ? `RTT median ${percentile(rtts, 0.5).toFixed(1)} ms, p90 ${percentile(rtts, 0.9).toFixed(1)} ms, max ${Math.max(...rtts).toFixed(1)} ms, lost ${lost}/${n}`
      : `no replies (lost ${lost}/${n}) — is the echo firmware running?`);
  }

  async function burst(): Promise<string> {
    const t = transport;
    if (!t) return report("not connected");
    echoedBytes = 0;
    const payload = new Uint8Array(200).map((_, i) => (i * 7 + 1) & 0xff);
    const expected = timing.burstFrames * payload.length;
    const t0 = performance.now();
    for (let i = 0; i < timing.burstFrames; i++) {
      seq = (seq + 1) & 0xff;
      await t.send(encodeFrame({ seq, type: MsgType.Status, payload }));
    }
    const deadline = t0 + timing.burstTimeoutMs;
    while (echoedBytes < expected && performance.now() < deadline) await sleep(20);
    const dt = Math.max(performance.now() - t0, 1) / 1000;
    return report(`echoed ${echoedBytes} / ${expected} payload bytes in ${dt.toFixed(2)} s → ${(echoedBytes / dt / 1024).toFixed(1)} kB/s round-trip`);
  }

  document.querySelectorAll<HTMLButtonElement>("button[data-t]").forEach((b) => (b.onclick = () => connect(b.dataset.t!)));
  $("#disconnect").onclick = disconnect;
  $("#ping").onclick = ping;
  $("#burst").onclick = burst;
  setConnected(null);

  return { connect, disconnect, ping, burst, get transport() { return transport; } };
}
