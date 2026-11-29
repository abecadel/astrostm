import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BLE_RX_UUID, BLE_SERVICE_UUID, BLE_TX_UUID } from "@astrostm/protocol";

const here = (f: string) => readFileSync(resolve(__dirname, f), "utf8");

describe("link-test firmware stays in sync", () => {
  it("embeds the current relay.html (run embed_relay.py after editing it)", () => {
    expect(here("link-test.ino")).toContain(`R"astro(${here("relay.html")})astro"`);
  });

  it("uses the shared BLE UUIDs", () => {
    const ino = here("link-test.ino");
    for (const u of [BLE_SERVICE_UUID, BLE_RX_UUID, BLE_TX_UUID]) expect(ino).toContain(`"${u}"`);
  });
});
