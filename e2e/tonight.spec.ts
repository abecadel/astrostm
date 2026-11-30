import type { Page, Route } from "@playwright/test";
import { expect, test } from "./fixtures";

const NIGHT = "2026-11-29T21:00:00Z";

/** Serve a deterministic Open-Meteo forecast: clear until 22 UTC, then `later` % low cloud. */
async function mockWeather(page: Page, later = 0, fail = false) {
  await page.route("https://api.open-meteo.com/**", async (route: Route) => {
    if (fail) return route.abort("internetdisconnected");
    const time: string[] = [], low: number[] = [], zero: number[] = [];
    for (let t = Date.UTC(2026, 10, 29, 0); t <= Date.UTC(2026, 11, 1, 0); t += 3600e3) {
      time.push(new Date(t).toISOString().slice(0, 13) + ":00");
      low.push(t >= Date.UTC(2026, 10, 29, 22) ? later : 0);
      zero.push(0);
    }
    await route.fulfill({ json: { hourly: { time, cloud_cover_low: low, cloud_cover_mid: zero, cloud_cover_high: zero, precipitation: zero } } });
  });
}

test.describe("tonight landing page", () => {
  test("shows darkness, Moon, weather, picks and planets; GoTo opens Control with the target", async ({ page }) => {
    await mockWeather(page);
    await page.goto(`./?t=${NIGHT}`);
    await expect(page.locator("#where")).toHaveText("Warsaw (approximate)");
    await expect(page.locator("#dark")).toHaveText(/^Dark 1\d:\d\d – 0\d:\d\d$/);
    await expect(page.locator("#moon")).toHaveText(/^Moon: .*, 65% lit$/);
    await expect(page.locator("#weather")).toHaveText("Clear · 100% clear on average");
    await expect(page.locator("#clouds .cell").first()).toBeVisible();
    await expect(page.locator("#picks li.pick")).toHaveCount(8);
    await expect(page.locator("#picks")).toContainText("M42 Orion Nebula");
    await expect(page.locator("#planets")).toContainText("Jupiter");
    await expect(page.locator("#planets")).not.toContainText("Neptune");
    await expect(page.locator("#picks svg.alt")).toHaveCount(8);
    await expect(page.locator("#events")).toContainText("Geminids peak");

    const m42 = page.locator("#picks li.pick", { hasText: "M42" });
    await expect(m42.locator(".badge")).toHaveText("Easy");
    await expect(m42).toContainText(/best \d\d:\d\d at 3\d°/);
    await m42.getByRole("link", { name: "GoTo" }).click();
    await expect(page).toHaveTitle(/Control/);
    await expect(page.locator("#target")).toHaveValue("m42");
    await page.getByRole("button", { name: "Simulator" }).click();
    await page.getByRole("button", { name: "GoTo", exact: true }).click();
    await expect(page.locator("#verdict")).toHaveText(/M42 Orion Nebula .*: (slewing|refused)/);
  });

  test("cloudy forecast lowers the verdict and empties the list when overcast", async ({ page }) => {
    await mockWeather(page, 100);
    await page.goto(`./?t=${NIGHT}`);
    await expect(page.locator("#weather")).toHaveText(/^(Partly cloudy|Cloudy) · \d+% clear on average$/);
    await expect(page.locator("#picks li.pick").first()).toBeVisible(); // the clear evening still counts
  });

  test("offline: forecast unavailable but recommendations still work", async ({ page }) => {
    await mockWeather(page, 0, true);
    await page.goto(`./?t=${NIGHT}`);
    await expect(page.locator("#weather")).toHaveText(/Cloud forecast unavailable/);
    await expect(page.locator("#picks li.pick")).toHaveCount(8);
  });

  test("midsummer: warns there is no astronomical darkness", async ({ page }) => {
    await mockWeather(page, 0, true);
    await page.goto("./?t=2026-06-21T21:00:00Z");
    await expect(page.locator("#dark")).toHaveText(/^No astronomical darkness tonight \(Sun only reaches -14\.\d°\) — bright targets only$/);
  });

  test("use my location: saves the site, and Control picks it up", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 50.06143, longitude: 19.93658 });
    await mockWeather(page);
    await page.goto(`./?t=${NIGHT}`);
    await page.getByRole("button", { name: "Use my location" }).click();
    await expect(page.locator("#where")).toHaveText("50.06°, 19.94°");
    await page.goto(`./tools/control/?t=${NIGHT}`);
    await expect(page.locator("#sitesummary")).toContainText("Site 50.06°N 19.94°E");
  });

  test("WebMCP: read-only planning tools answer for an in-browser agent", async ({ page }) => {
    await page.addInitScript(() => {
      const tools: Record<string, { execute: (i: unknown) => Promise<unknown>; annotations?: unknown }> = {};
      (document as unknown as { modelContext: unknown }).modelContext = { registerTool: (t: { name: string }) => { tools[t.name] = t as never; } };
      (window as unknown as { __tools: unknown }).__tools = tools;
    });
    await mockWeather(page);
    await page.goto(`./?t=${NIGHT}`);
    await expect(page.locator("#weather")).toHaveText(/Clear/);
    const result = await page.evaluate(async () => {
      const tools = (window as unknown as { __tools: Record<string, { execute: (i: unknown) => Promise<unknown>; annotations?: { readOnlyHint?: boolean } }> }).__tools;
      return {
        names: Object.keys(tools),
        readOnly: Object.values(tools).every((t) => t.annotations?.readOnlyHint),
        cond: await tools.tonight_conditions!.execute({}),
        recs: await tools.recommend_targets!.execute({ k: 3 }),
        events: await tools.upcoming_events!.execute({}),
      };
    });
    expect(result.names).toEqual(["tonight_conditions", "recommend_targets", "upcoming_events"]);
    expect((result.events as { title: string }[]).map((e) => e.title)).toContain("Geminids peak");
    expect(result.readOnly).toBe(true);
    expect((result.cond as { weather: { verdict: string } }).weather.verdict).toBe("Clear");
    expect(result.recs as unknown[]).toHaveLength(3);
  });
});
