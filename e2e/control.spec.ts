import { sunPosition, toEquatorial } from "@astrostm/astro";
import { expect, test } from "./fixtures";

const WARSAW = { latDeg: 52.2297, lonDeg: 21.0122 };
const NIGHT = "2026-12-21T22:00:00Z";
const NOON = "2026-06-21T10:50:00Z";

test.describe("control page with the simulator", () => {
  test("connect, live position, GoTo Polaris, mount arrives", async ({ page }) => {
    await page.goto(`./tools/control/?t=${NIGHT}`);
    await expect(page.locator("#sitesummary")).toHaveText("Site 52.23°N 21.01°E · UTC 22:00");
    await expect(page.locator("#pos")).toHaveText("not connected");
    await expect(page.locator("#stop")).toBeDisabled();
    await page.getByRole("button", { name: "Simulator" }).click();
    await expect(page.locator("#conn")).toHaveText("connected via Simulator · simulated mount · firmware 1");
    await expect(page.locator("#pos")).toHaveText("Az 0.00°  ·  Alt 45.00°");
    await expect(page.getByRole("button", { name: "STOP" })).toBeInViewport(); // pinned, always reachable
    await page.locator("#target").selectOption("polaris");
    await page.getByRole("button", { name: "GoTo", exact: true }).click();
    await expect(page.locator("#verdict")).toHaveText(/^Polaris: slewing to Az .*, Alt 52\.\d\d°$/);
    await expect(page.locator("#flags")).toHaveText("moving");
    await expect(page.locator("#flags")).toHaveText("idle", { timeout: 10_000 });
    await expect(page.locator("#pos")).toHaveText(/Alt 52\.\d\d°/);
  });

  test("refuses a target below the horizon", async ({ page }) => {
    await page.goto(`./tools/control/?t=${NIGHT}`);
    await page.getByRole("button", { name: "Simulator" }).click();
    const south = toEquatorial({ azDeg: 180, altDeg: -25 }, WARSAW, new Date(NIGHT));
    await page.getByText("Coordinates (RA/Dec, J2000)").click();
    await page.locator("#ra").fill(south.raDeg.toFixed(2));
    await page.locator("#dec").fill(south.decDeg.toFixed(2));
    await page.getByRole("button", { name: "GoTo RA/Dec" }).click();
    await expect(page.locator("#verdict")).toHaveText(/refused — target is below the horizon limit/);
    await expect(page.locator("#flags")).toHaveText("idle");
  });

  test("horizon mask: Polaris refused behind a tall northern obstacle", async ({ page }) => {
    await page.goto(`./tools/control/?t=${NIGHT}`);
    await page.getByRole("button", { name: "Simulator" }).click();
    await page.locator("#sitesummary").click();
    await page.locator("#horizon").fill("0:60, 90:10, 270:10");
    await expect(page.locator("#sitesummary")).toContainText("horizon: 3 points");
    await page.locator("#target").selectOption("polaris");
    await page.getByRole("button", { name: "GoTo", exact: true }).click();
    await expect(page.locator("#verdict")).toHaveText(/Polaris: refused — target is below the horizon limit \(52\.\d° < 5\d\.\d°\)/);
    await page.locator("#horizon").fill("0:sixty");
    await page.getByRole("button", { name: "GoTo", exact: true }).click();
    await expect(page.locator("#verdict")).toHaveText('Polaris: horizon point "0:sixty" is not az:alt');
    await page.locator("#horizon").fill("0:20");
    await page.getByRole("button", { name: "GoTo", exact: true }).click();
    await expect(page.locator("#verdict")).toHaveText(/Polaris: slewing/);
  });

  test("refuses to point near the Sun in daytime", async ({ page }) => {
    await page.goto(`./tools/control/?t=${NOON}`);
    await page.getByRole("button", { name: "Simulator" }).click();
    const sun = sunPosition(new Date(NOON));
    await page.getByText("Coordinates (RA/Dec, J2000)").click();
    await page.locator("#ra").fill((sun.raDeg + 3).toFixed(2));
    await page.locator("#dec").fill(sun.decDeg.toFixed(2));
    await page.getByRole("button", { name: "GoTo RA/Dec" }).click();
    await expect(page.locator("#verdict")).toHaveText(/never point at the Sun without a solar filter/);
  });

  test("jog pad moves while held; STOP and Escape halt a slew", async ({ page }) => {
    await page.goto(`./tools/control/?t=${NIGHT}`);
    await page.getByRole("button", { name: "Simulator" }).click();
    await expect(page.locator("#pos")).toHaveText(/Alt 45\.00°/);
    const up = page.getByRole("button", { name: "▲ up" });
    await up.hover();
    await page.mouse.down();
    const alt = async () => Number((await page.locator("#pos").textContent())!.match(/Alt ([\d.]+)/)?.[1] ?? NaN);
    await expect.poll(alt).toBeGreaterThan(45.5); // moves while held
    await page.mouse.up();
    await expect(page.locator("#flags")).toHaveText("idle");
    const stopped = await alt();
    await page.waitForTimeout(300);
    expect(await alt()).toBe(stopped); // and stops on release

    // Circumpolar targets (always well above the horizon from Warsaw).
    await page.locator("#target").selectOption("m81");
    await page.getByRole("button", { name: "GoTo", exact: true }).click();
    await expect(page.locator("#flags")).toHaveText("moving");
    await page.getByRole("button", { name: "STOP" }).click();
    await expect(page.locator("#flags")).toHaveText("idle");
    await page.getByText("Log", { exact: true }).click();
    await expect(page.locator("#log")).toContainText("STOP");

    await page.locator("#target").selectOption("ngc869");
    await page.getByRole("button", { name: "GoTo", exact: true }).click();
    await expect(page.locator("#flags")).toHaveText("moving");
    await page.keyboard.press("Escape");
    await expect(page.locator("#flags")).toHaveText("idle");
  });

  test("use my location fills the site", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 50.06143, longitude: 19.93658 });
    await page.goto(`./tools/control/?t=${NIGHT}`);
    await page.locator("#sitesummary").click();
    await page.getByRole("button", { name: "Use my location" }).click();
    await expect(page.locator("#lat")).toHaveValue("50.0614");
    await expect(page.locator("#sitesummary")).toContainText("Site 50.06°N 19.94°E");
    await expect(page.locator("#lon")).toHaveValue("19.9366");
  });

  test("connect failures: nothing listening, and a device that is not an astrostm box", async ({ page }) => {
    await page.goto(`./tools/control/?t=${NIGHT}`);
    await page.getByText("More connection options").click();
    await page.locator("#wsurl").fill("ws://localhost:1/");
    await page.getByRole("button", { name: "Wi-Fi", exact: true }).click();
    await page.getByText("Log", { exact: true }).click();
    await expect(page.locator("#log")).toContainText("connect failed (Wi-Fi WebSocket)");
    // The e2e echo server just reflects bytes: our own hello comes back, which is not a valid reply.
    await page.locator("#wsurl").fill("ws://localhost:8765/");
    await page.getByRole("button", { name: "Wi-Fi", exact: true }).click();
    await expect(page.locator("#log")).toContainText("unexpected reply hello to hello");
    await expect(page.locator("#conn")).toHaveText("disconnected");
    await expect(page.locator("#stop")).toBeDisabled();
  });

  test("location permission denied is reported", async ({ page }) => {
    await page.goto(`./tools/control/?t=${NIGHT}`);
    await page.locator("#sitesummary").click();
    await page.getByRole("button", { name: "Use my location" }).click();
    await page.getByText("Log", { exact: true }).click();
    await expect(page.locator("#log")).toContainText("location unavailable");
  });

  test("reconnecting replaces the previous connection", async ({ page }) => {
    await page.goto(`./tools/control/?t=${NIGHT}`);
    await page.getByRole("button", { name: "Simulator" }).click();
    await expect(page.locator("#conn")).toHaveText(/^connected via Simulator/);
    await page.getByRole("button", { name: "Simulator" }).click();
    await expect(page.locator("#conn")).toHaveText(/^connected via Simulator/);
    await expect(page.locator("#pos")).toHaveText("Az 0.00°  ·  Alt 45.00°");
  });

  test("real network box: GoTo over Wi-Fi, box stops answering, box drops the link", async ({ page, request }) => {
    await request.get("http://127.0.0.1:4180/box/mute?on=0");
    await page.goto(`./tools/control/?t=${NIGHT}`);
    await page.getByText("More connection options").click();
    await page.locator("#wsurl").fill("ws://localhost:8766/");
    await page.getByRole("button", { name: "Wi-Fi", exact: true }).click();
    await expect(page.locator("#conn")).toHaveText("connected via Wi-Fi WebSocket · simulated mount · firmware 1");
    await page.locator("#target").selectOption("m81");
    await page.getByRole("button", { name: "GoTo", exact: true }).click();
    await expect(page.locator("#verdict")).toHaveText(/M81 Bode's Galaxy: slewing/);
    await expect(page.locator("#flags")).toHaveText("moving");

    await request.get("http://127.0.0.1:4180/box/mute?on=1");
    await expect(page.locator("#flags")).toHaveText("status: no reply to getStatus within 1500 ms", { timeout: 5000 });
    await page.getByRole("button", { name: "STOP" }).click();
    await expect(page.locator("#verdict")).toHaveText("stop failed: no reply to stop within 1500 ms", { timeout: 5000 });

    await request.get("http://127.0.0.1:4180/box/mute?on=0");
    await request.get("http://127.0.0.1:4180/box/drop");
    await expect(page.locator("#conn")).toHaveText("disconnected");
    await page.getByText("Log", { exact: true }).click();
    await expect(page.locator("#log")).toContainText("WebSocket closed (1011)");
    await expect(page.locator("#stop")).toBeDisabled();
  });

  test("home page links to Control", async ({ page }) => {
    await page.goto("./");
    await page.getByRole("link", { name: /Control/ }).click();
    await expect(page).toHaveTitle(/Control/);
  });
});
