import { encodeFrame, MsgType } from "@astrostm/protocol";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TIMING, initLinkPage, makeTransport, percentile } from "../src/link.js";
import { BleTransport } from "../src/transports/ble.js";
import { RelayTransport } from "../src/transports/relay.js";
import { WebSerialTransport } from "../src/transports/webserial.js";
import { WebSocketTransport } from "../src/transports/websocket.js";
import { WebUsbTransport } from "../src/transports/webusb.js";
import { $ } from "../src/ui.js";
import { flush, loadPage, tick } from "./helpers.js";

const FAST = { pingCount: 3, pingIntervalMs: 1, settleMs: 5, burstFrames: 3, burstTimeoutMs: 50 };

/** In-memory WebSocket: "echo" mode reflects bytes; "drop" ignores them; "fail" errors on connect. */
function stubWebSocket(mode: "echo" | "drop" | "fail" | "garbage") {
  class FakeWS {
    static OPEN = 1;
    readyState = 0;
    binaryType = "blob";
    onopen?: () => void;
    onerror?: () => void;
    onclose?: (e: { code: number }) => void;
    onmessage?: (e: { data: unknown }) => void;
    constructor(public url: string) {
      setTimeout(() => (mode === "fail" ? this.onerror?.() : ((this.readyState = 1), this.onopen?.())), 0);
    }
    send(d: Uint8Array) {
      if (mode === "drop") return;
      const out = mode === "garbage" ? new Uint8Array([5, 1, 2, 0]) : d.slice();
      setTimeout(() => this.onmessage?.({ data: out.buffer }), 0);
    }
    close() { this.readyState = 3; this.onclose?.({ code: 1000 }); }
  }
  vi.stubGlobal("WebSocket", FakeWS);
}

beforeEach(() => loadPage("tools/link/index.html"));

describe("link helpers", () => {
  it("percentile uses nearest rank", () => {
    expect(percentile([5, 1, 3], 0.5)).toBe(3);
    expect(percentile([5, 1, 3], 0.99)).toBe(5);
    expect(DEFAULT_TIMING.pingCount).toBe(20);
  });

  it("makeTransport builds each kind and rejects unknown ones", () => {
    expect(makeTransport("ble", "", "")).toBeInstanceOf(BleTransport);
    expect(makeTransport("usb", "", "")).toBeInstanceOf(WebUsbTransport);
    expect(makeTransport("serial", "", "")).toBeInstanceOf(WebSerialTransport);
    expect(makeTransport("ws", "ws://a/", "")).toBeInstanceOf(WebSocketTransport);
    expect(makeTransport("relay", "", "http://192.168.4.1/relay.html")).toBeInstanceOf(RelayTransport);
    expect(() => makeTransport("pigeon", "", "")).toThrow("unknown transport pigeon");
  });
});

describe("link page", () => {
  it("shows support and an iOS hint on iPhone", () => {
    vi.stubGlobal("navigator", { ...navigator, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0)" });
    initLinkPage(FAST);
    expect($("#support").textContent).toContain("webSocket");
    expect($("#support").textContent).toContain("iOS:");
  });

  it("refuses tests while disconnected", async () => {
    const page = initLinkPage(FAST);
    expect($("#support").textContent).not.toContain("iOS:");
    expect(await page.ping()).toBe("not connected");
    expect(await page.burst()).toBe("not connected");
    expect($<HTMLButtonElement>("#ping").disabled).toBe(true);
    await page.disconnect();
  });

  it("connects over WebSocket, pings and measures throughput", async () => {
    stubWebSocket("echo");
    const page = initLinkPage(FAST);
    await page.connect("ws");
    expect($("#status").textContent).toBe("connected via Wi-Fi WebSocket");
    expect($<HTMLButtonElement>("#ping").disabled).toBe(false);
    expect(await page.ping()).toMatch(/^RTT median [\d.]+ ms, p90 [\d.]+ ms, max [\d.]+ ms, lost 0\/3$/);
    expect(await page.burst()).toMatch(/^echoed 600 \/ 600 payload bytes/);
    await page.disconnect();
    expect($("#status").textContent).toBe("disconnected");
  });

  it("reports lost pings and burst timeouts when nothing echoes", async () => {
    stubWebSocket("drop");
    const page = initLinkPage(FAST);
    await page.connect("ws");
    expect(await page.ping()).toBe("no replies (lost 3/3) — is the echo firmware running?");
    expect(await page.burst()).toMatch(/^echoed 0 \/ 600/);
  });

  it("logs corrupt frames", async () => {
    stubWebSocket("garbage");
    const page = initLinkPage(FAST);
    await page.connect("ws");
    await page.transport!.send(encodeFrame({ seq: 1, type: MsgType.Ping, payload: new Uint8Array() }));
    await tick(5);
    expect($("#log").textContent).toContain("frame error");
  });

  it("logs connect failures, closes the previous transport and reacts to remote close", async () => {
    stubWebSocket("echo");
    const page = initLinkPage(FAST);
    await page.connect("ws");
    const first = page.transport!;
    const closeSpy = vi.spyOn(first, "close");
    stubWebSocket("fail");
    await page.connect("ws");
    expect(closeSpy).toHaveBeenCalled();
    expect($("#log").textContent).toContain("connect failed (Wi-Fi WebSocket)");
    expect(page.transport).toBeNull();

    stubWebSocket("echo");
    await page.connect("ws");
    page.transport!.onClose("remote went away");
    expect($("#status").textContent).toBe("disconnected");
    expect($("#log").textContent).toContain("remote went away");
  });

  it("wires the buttons", async () => {
    stubWebSocket("echo");
    initLinkPage(FAST);
    $<HTMLButtonElement>('button[data-t="ws"]').click();
    await tick(5);
    expect($("#status").textContent).toBe("connected via Wi-Fi WebSocket");
    $("#ping").click();
    $("#burst").click();
    await tick(60);
    expect($("#stats").textContent).not.toBe("");
    $("#disconnect").click();
    await flush();
    expect($("#status").textContent).toBe("disconnected");
  });
});
