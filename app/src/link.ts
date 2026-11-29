import { encodeFrame, FrameDecoder, MsgType, type Frame } from "@astrostm/protocol";
import { $, initNightMode, logTo } from "./ui.js";
import { BleTransport } from "./transports/ble.js";
import { RelayTransport } from "./transports/relay.js";
import { support, type Transport } from "./transports/types.js";
import { WebSerialTransport } from "./transports/webserial.js";
import { WebSocketTransport } from "./transports/websocket.js";
import { WebUsbTransport } from "./transports/webusb.js";

initNightMode();
const log = logTo($("#log"));
const status = $("#status");
const stats = $("#stats");

const sup = support();
$("#support").innerHTML = Object.entries(sup)
  .map(([k, v]) => `<span class="${v ? "ok" : "bad"}">${v ? "✓" : "✗"} ${k}</span>`)
  .join(" &nbsp; ") +
  (/iPhone|iPad/.test(navigator.userAgent) ? `<p class="muted">iOS: Bluetooth/USB aren't available in Safari. Use the Wi-Fi relay, or the WebBLE extension / Bluefy browser.</p>` : "");

let transport: Transport | null = null;
const pending = new Map<number, number>(); // seq -> sent time
let seq = 0;
let rtts: number[] = [];
let burstBytes = 0;

const decoder = new FrameDecoder(onFrame, (e) => log(`frame error: ${e.message}`));

function onFrame(f: Frame) {
  const t0 = pending.get(f.seq);
  if (t0 !== undefined) {
    pending.delete(f.seq);
    rtts.push(performance.now() - t0);
  }
  burstBytes += f.payload.length;
}

function setConnected(t: Transport | null) {
  transport = t;
  status.textContent = t ? `connected via ${t.name}` : "disconnected";
  status.className = t ? "ok" : "";
  for (const id of ["#ping", "#burst", "#disconnect"]) $<HTMLButtonElement>(id).disabled = !t;
}

function make(kind: string): Transport {
  switch (kind) {
    case "ble": return new BleTransport();
    case "usb": return new WebUsbTransport();
    case "serial": return new WebSerialTransport();
    case "ws": return new WebSocketTransport($<HTMLInputElement>("#wsurl").value);
    case "relay": return new RelayTransport($<HTMLInputElement>("#relayurl").value);
    default: throw new Error(kind);
  }
}

document.querySelectorAll<HTMLButtonElement>("button[data-t]").forEach((b) => {
  b.onclick = async () => {
    await transport?.close();
    const t = make(b.dataset.t!);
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
  };
});

$("#disconnect").onclick = async () => { await transport?.close(); setConnected(null); };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pct = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] ?? NaN;

$("#ping").onclick = async () => {
  if (!transport) return;
  rtts = [];
  pending.clear();
  for (let i = 0; i < 20; i++) {
    const s = (seq = (seq + 1) & 0xff);
    pending.set(s, performance.now());
    await transport.send(encodeFrame({ seq: s, type: MsgType.Ping, payload: new Uint8Array([i]) }));
    await sleep(100);
  }
  await sleep(1000);
  const lost = pending.size;
  stats.textContent = rtts.length
    ? `RTT median ${pct(rtts, 0.5).toFixed(1)} ms, p90 ${pct(rtts, 0.9).toFixed(1)} ms, max ${Math.max(...rtts).toFixed(1)} ms, lost ${lost}/20`
    : `no replies (lost ${lost}/20) — is the echo firmware running?`;
  log(stats.textContent);
};

$("#burst").onclick = async () => {
  if (!transport) return;
  burstBytes = 0;
  const payload = new Uint8Array(200).map((_, i) => (i * 7 + 1) & 0xff);
  const t0 = performance.now();
  for (let i = 0; i < 50; i++) {
    seq = (seq + 1) & 0xff;
    await transport.send(encodeFrame({ seq, type: MsgType.Status, payload }));
  }
  const deadline = t0 + 15000;
  while (burstBytes < 50 * 200 && performance.now() < deadline) await sleep(20);
  const dt = (performance.now() - t0) / 1000;
  stats.textContent = `echoed ${burstBytes} / ${50 * 200} payload bytes in ${dt.toFixed(2)} s → ${(burstBytes / dt / 1024).toFixed(1)} kB/s round-trip`;
  log(stats.textContent);
};
