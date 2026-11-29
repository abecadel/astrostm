// E2E helper servers (stand-ins for the box firmware):
//  - WebSocket echo on :8765           (link-test firmware: echoes bytes)
//  - WebSocket "box" on :8766          (a real SimBox speaking the astrostm protocol over the network)
//  - HTTP on :4180                     relay.html (as served by the box) + /box/* fault switches
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { SimBox } from "@astrostm/sim";
import { WebSocketServer, type WebSocket } from "ws";

const relayHtml = readFileSync(new URL("../firmware/esp32c3/link-test/relay.html", import.meta.url));

const echo = new WebSocketServer({ port: 8765 });
echo.on("connection", (ws) => ws.on("message", (data, isBinary) => ws.send(data, { binary: isBinary })));

let muted = false;
const boxClients = new Set<WebSocket>();
const boxes = new WebSocketServer({ port: 8766 });
boxes.on("connection", (ws) => {
  boxClients.add(ws);
  const box = new SimBox({ azDeg: 0, altDeg: 45 });
  box.onSend = (b) => { if (!muted) ws.send(b); };
  const timer = setInterval(() => box.step(0.05), 50);
  ws.on("message", (data) => box.receive(new Uint8Array(data as Buffer)));
  ws.on("close", () => { clearInterval(timer); boxClients.delete(ws); });
});

createServer((req, res) => {
  const url = req.url ?? "";
  if (url.startsWith("/relay.html")) {
    res.writeHead(200, { "content-type": "text/html", "cache-control": "no-store" });
    res.end(relayHtml);
  } else if (url === "/health") {
    res.end("ok");
  } else if (url.startsWith("/box/mute")) {
    muted = url.endsWith("on=1");
    res.writeHead(200, { "access-control-allow-origin": "*" }).end(`muted=${muted}`);
  } else if (url === "/box/drop") {
    for (const ws of boxClients) ws.close(1011, "box reset");
    res.writeHead(200, { "access-control-allow-origin": "*" }).end("dropped");
  } else {
    res.writeHead(404).end();
  }
}).listen(4180, "127.0.0.1");

console.log("e2e servers: ws echo :8765, ws box :8766, http :4180 (relay.html, /box/mute, /box/drop)");
