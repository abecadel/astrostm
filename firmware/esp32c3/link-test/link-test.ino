/*
 * astrostm link-test firmware for ESP32-C3 (Arduino core 3.x).
 * TEST ONLY: echoes every byte it receives back on the same transport, so the
 * app's /tools/link/ page can measure BLE, USB (WebUSB / Web Serial) and Wi-Fi
 * (WebSocket + iOS relay) round-trips. No telescope is involved.
 *
 * Board:     "ESP32C3 Dev Module" (or XIAO_ESP32C3), "USB CDC On Boot: Enabled"
 * Libraries: WebSockets by Markus Sattler (Links2004) >= 2.4
 *            (BLE, WiFi, WebServer come with the ESP32 core)
 * Wi-Fi AP:  SSID "astrostm-XXXX", password "astrostm1", IP 192.168.4.1
 *
 * UUIDs must match packages/protocol/src/ids.ts.
 * Status: written without hardware; compile/flash untested.
 */
#include <WiFi.h>
#include <WebServer.h>
#include <WebSocketsServer.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>

#define SERVICE_UUID "a5700001-5b1e-4c3e-9f2b-6d1a2c7e0001"
#define RX_UUID      "a5700002-5b1e-4c3e-9f2b-6d1a2c7e0001"
#define TX_UUID      "a5700003-5b1e-4c3e-9f2b-6d1a2c7e0001"

static const char RELAY_HTML[] PROGMEM = R"astro(<!doctype html>
<!-- Served by the astrostm box over plain HTTP. Bridges ws://<box>:81/ to the
     HTTPS app (window.opener) with postMessage. Embedded into link-test.ino as RELAY_HTML. -->
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>astrostm relay</title>
<style>body{background:#000;color:#ff3b30;font:16px system-ui;padding:16px}</style></head>
<body><h3>astrostm relay</h3><p id="s">starting…</p>
<p>Keep this tab open and switch back to the astrostm app.</p>
<script>
const s = document.getElementById('s');
const params = new URLSearchParams(location.search);
const appOrigin = params.get('origin');
const wsPort = Number(params.get('wsport')) || 81;
const allowed = ['https://abecadel.github.io', 'http://localhost:5173', 'http://localhost:4173'];
if (!appOrigin || !allowed.includes(appOrigin) || !window.opener) {
  s.textContent = 'Open this page from the astrostm app.';
} else {
  const post = (m, t) => window.opener.postMessage(Object.assign({ astrostm: 'relay' }, m), appOrigin, t);
  const ws = new WebSocket('ws://' + location.hostname + ':' + wsPort + '/');
  ws.binaryType = 'arraybuffer';
  ws.onopen = () => { s.textContent = 'connected'; post({ type: 'open' }); };
  ws.onclose = (e) => { s.textContent = 'closed'; post({ type: 'close', reason: 'ws ' + e.code }); };
  ws.onmessage = (e) => { if (e.data instanceof ArrayBuffer) post({ type: 'data', bytes: e.data }, [e.data]); };
  window.addEventListener('message', (e) => {
    if (e.origin !== appOrigin || !e.data || e.data.astrostm !== 'app') return;
    if (e.data.type === 'data' && ws.readyState === 1) ws.send(e.data.bytes);
  });
}
</script></body></html>
)astro";

WebServer http(80);
WebSocketsServer ws(81);
BLECharacteristic *txChar = nullptr;
volatile bool bleConnected = false;
String apName;

// ---------- BLE ----------
class ServerCb : public BLEServerCallbacks {
  void onConnect(BLEServer *) override { bleConnected = true; }
  void onDisconnect(BLEServer *s) override { bleConnected = false; s->getAdvertising()->start(); }
};

class RxCb : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *c) override {
    String v = c->getValue();
    if (!txChar || !bleConnected) return;
    // Echo in 20-byte notifications (always fits the minimum ATT MTU).
    for (size_t i = 0; i < v.length(); i += 20) {
      size_t n = min((size_t)20, v.length() - i);
      txChar->setValue((uint8_t *)v.c_str() + i, n);
      txChar->notify();
      delay(2);
    }
  }
};

void setupBle() {
  BLEDevice::init(apName.c_str());
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCb());
  BLEService *svc = server->createService(SERVICE_UUID);
  BLECharacteristic *rx = svc->createCharacteristic(
      RX_UUID, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  rx->setCallbacks(new RxCb());
  txChar = svc->createCharacteristic(TX_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  txChar->addDescriptor(new BLE2902());
  svc->start();
  BLEAdvertising *adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(SERVICE_UUID);
  adv->setScanResponse(true);
  adv->start();
}

// ---------- Wi-Fi ----------
void onWs(uint8_t client, WStype_t type, uint8_t *payload, size_t len) {
  if (type == WStype_BIN || type == WStype_TEXT) ws.sendBIN(client, payload, len);
}

void setupWifi() {
  WiFi.mode(WIFI_AP);
  WiFi.softAP(apName.c_str(), "astrostm1");
  http.on("/relay.html", HTTP_GET, [] {
    http.sendHeader("Cache-Control", "no-store");
    http.send_P(200, "text/html", RELAY_HTML);
  });
  http.on("/", HTTP_GET, [] {
    http.sendHeader("Access-Control-Allow-Origin", "*");
    http.send(200, "application/json", "{\"device\":\"astrostm-link-test\",\"ws\":81}");
  });
  http.begin();
  ws.begin();
  ws.onEvent(onWs);
}

void setup() {
  Serial.begin(115200);
  uint64_t mac = ESP.getEfuseMac();
  char id[5];
  snprintf(id, sizeof id, "%04X", (unsigned)(mac >> 32) & 0xFFFF);
  apName = String("astrostm-") + id;
  setupWifi();
  setupBle();
}

void loop() {
  // USB CDC echo (WebUSB on Android / Web Serial on desktop).
  uint8_t buf[256];
  int n = Serial.available();
  if (n > 0) {
    n = Serial.readBytes(buf, min(n, (int)sizeof buf));
    Serial.write(buf, n);
  }
  http.handleClient();
  ws.loop();
}
