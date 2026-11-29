import { expect, test } from "@playwright/test";

test("camera diagnostics: start fake camera, list controls, stack frames, detect, report", async ({ page }) => {
  await page.goto("./tools/camera/");
  await expect(page.locator("#capture")).toBeDisabled();
  await page.locator("#start").click();
  await expect(page.locator("#controls table")).toBeVisible();
  await expect(page.locator("#controls")).toContainText("exposureTime");
  await expect(page.locator("#capture")).toBeEnabled();

  await page.locator("#astro").click(); // applies what the browser supports, or explains why not
  await page.locator("#frames").fill("3");
  await page.locator("#capture").click();
  await expect(page.locator("#result")).toContainText(/\d+ stars detected from 3 frame\(s\) at \d+×\d+/);

  const report = JSON.parse((await page.locator("#report").textContent())!);
  expect(report.tool).toBe("astrostm camera diagnostics v1");
  expect(report.runs).toHaveLength(1);
  expect(report.runs[0]).toMatchObject({ source: "video-stack", frames: 3 });
  expect(report.capabilities).toBeTruthy();

  await page.locator("#copy").click();
  await expect(page.locator("#copied")).toHaveText(/copied|clipboard blocked/);

  await page.locator("#stop").click();
  await expect(page.locator("#start")).toBeEnabled();
});
