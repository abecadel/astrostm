import { expect, test, type Page } from "@playwright/test";
import { installDeviceMocks } from "./mocks";

async function pingAndBurst(page: Page) {
  await page.locator("#ping").click();
  await expect(page.locator("#stats")).toHaveText(/RTT median [\d.]+ ms.*lost 0\/20/, { timeout: 15_000 });
  await page.locator("#burst").click();
  await expect(page.locator("#stats")).toHaveText(/^echoed 10000 \/ 10000 payload bytes/, { timeout: 20_000 });
}

test.describe("link test against echo devices", () => {
  for (const [label, name] of [
    ["Bluetooth", "Web Bluetooth"],
    ["USB cable (WebUSB)", "WebUSB"],
    ["Web Serial", "Web Serial"],
  ] as const) {
    test(`${name}: connect, ping, throughput, disconnect`, async ({ page }) => {
      await page.addInitScript(installDeviceMocks);
      await page.goto("./tools/link/");
      await page.getByRole("button", { name: label }).click();
      await expect(page.locator("#status")).toHaveText(`connected via ${name}`);
      await pingAndBurst(page);
      await page.locator("#disconnect").click();
      await expect(page.locator("#status")).toHaveText("disconnected");
    });
  }

  test("Wi-Fi WebSocket to a real echo server", async ({ page }) => {
    await page.goto("./tools/link/");
    await page.locator("#wsurl").fill("ws://localhost:8765/");
    await page.getByRole("button", { name: "Wi-Fi WebSocket" }).click();
    await expect(page.locator("#status")).toHaveText("connected via Wi-Fi WebSocket");
    await pingAndBurst(page);
  });

  test("iOS relay: real relay.html on another origin bridges ws ↔ postMessage", async ({ page }) => {
    await page.goto("./tools/link/");
    await page.locator("#relayurl").fill("http://127.0.0.1:4180/relay.html?wsport=8765");
    const [popup] = await Promise.all([
      page.waitForEvent("popup"),
      page.getByRole("button", { name: "Wi-Fi relay (iOS)" }).click(),
    ]);
    await expect(popup.locator("#s")).toHaveText("connected");
    await expect(page.locator("#status")).toHaveText("connected via Wi-Fi relay popup");
    await pingAndBurst(page);
    await page.locator("#disconnect").click();
    await expect(page.locator("#status")).toHaveText("disconnected");
  });

  test("connection failures are reported, not thrown", async ({ page }) => {
    await page.goto("./tools/link/");
    await page.locator("#wsurl").fill("ws://localhost:1/");
    await page.getByRole("button", { name: "Wi-Fi WebSocket" }).click();
    await expect(page.locator("#log")).toContainText("connect failed (Wi-Fi WebSocket)");
    await expect(page.locator("#status")).toHaveText("disconnected");
    await expect(page.locator("#ping")).toBeDisabled();
  });
});

test("relay page refuses to run when not opened by the app", async ({ page }) => {
  await page.goto("http://127.0.0.1:4180/relay.html?origin=https://evil.example");
  await expect(page.locator("#s")).toHaveText("Open this page from the astrostm app.");
});

test.describe("iPhone user agent", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1" });
  test("shows the iOS transport hint", async ({ page }) => {
    await page.goto("./tools/link/");
    await expect(page.locator("#support")).toContainText("iOS: Bluetooth/USB aren't available in Safari");
  });
});
