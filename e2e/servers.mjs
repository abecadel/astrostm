// E2E helper servers (stand-ins for the ESP32-C3 link-test firmware):
//  - WebSocket echo on :8765           (the box's ws://192.168.4.1:81/)
//  - HTTP on :4180 serving relay.html  (the box's http://192.168.4.1/relay.html), a different origin than the app
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { WebSocketServer } from "ws";

const relayHtml = readFileSync(new URL("../firmware/esp32c3/link-test/relay.html", import.meta.url));

const wss = new WebSocketServer({ port: 8765 });
wss.on("connection", (ws) => ws.on("message", (data, isBinary) => ws.send(data, { binary: isBinary })));

createServer((req, res) => {
  if (req.url?.startsWith("/relay.html")) {
    res.writeHead(200, { "content-type": "text/html", "cache-control": "no-store" });
    res.end(relayHtml);
  } else if (req.url === "/health") {
    res.end("ok");
  } else {
    res.writeHead(404).end();
  }
}).listen(4180, "127.0.0.1");

console.log("e2e servers: ws echo :8765, relay http://127.0.0.1:4180/relay.html");
