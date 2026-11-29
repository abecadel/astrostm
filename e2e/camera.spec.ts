import { expect, test } from "./fixtures";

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

import { denyCamera, denyClipboard, exposeManualCameraControls, hideCameraControls } from "./camera-mocks";

test("manual exposure controls: night-sky preset, per-control edits, errors logged, takePhoto", async ({ page }) => {
  await page.addInitScript(exposeManualCameraControls);
  await page.goto("./tools/camera/");
  await page.locator("#start").click();
  const row = (k: string) => page.locator("#controls tr", { has: page.locator(`td:text-is("${k}")`) });
  await expect(row("exposureTime").locator("td").nth(1)).toHaveText("1 … 5000 (step 1)");
  await expect(page.locator("#controls")).not.toContainText("No manual exposure");

  await page.locator("#astro").click();
  await expect(row("exposureTime").locator("td").nth(2)).toHaveText("5000");
  await expect(row("focusDistance").locator("td").nth(2)).toHaveText("0");
  await expect(row("exposureMode").locator("td").nth(2)).toHaveText("manual");

  await row("iso").locator("input").fill("800");
  await row("iso").locator("input").dispatchEvent("change");
  await expect(row("iso").locator("td").nth(2)).toHaveText("800");
  await row("whiteBalanceMode").locator("select").selectOption("manual");
  await expect(row("whiteBalanceMode").locator("td").nth(2)).toHaveText("manual");
  await row("torch").locator("button").click();
  await expect(row("torch").locator("td").nth(2)).toHaveText("true");

  await row("iso").locator("input").fill("9999");
  await row("iso").locator("input").dispatchEvent("change");
  await expect(page.locator("#report")).toContainText("iso out of range");

  await page.locator("#photo").click();
  await expect(page.locator("#result")).toContainText(/stars detected from 1 frame\(s\)/);
  const report = JSON.parse((await page.locator("#report").textContent())!);
  expect(report.runs[0].source).toBe("takePhoto");
  expect(report.runs[0].settings.exposureTime).toBe(5000);
});

test("pick a specific camera and resolution", async ({ page }) => {
  await page.goto("./tools/camera/");
  await page.locator("#start").click();
  await expect(page.locator("#controls table")).toBeVisible();
  const option = page.locator("#device option").nth(1);
  await page.locator("#device").selectOption(await option.getAttribute("value"));
  await page.locator("#res").selectOption("1280x720");
  await page.locator("#stop").click();
  await page.locator("#start").click();
  await expect(page.locator("#capture")).toBeEnabled();
  const report = JSON.parse((await page.locator("#report").textContent())!);
  expect(report.devices.length).toBeGreaterThan(0);
});

test("browser without manual controls explains the limitation", async ({ page }) => {
  await page.addInitScript(hideCameraControls);
  await page.addInitScript(denyClipboard);
  await page.goto("./tools/camera/");
  await page.locator("#start").click();
  await expect(page.locator("#controls")).toContainText("No manual exposure in this browser");
  await page.locator("#astro").click();
  await expect(page.locator("#controls")).toContainText("No manual controls available to apply");
  await page.locator("#copy").click();
  await expect(page.locator("#copied")).toHaveText(/clipboard blocked/);
});

test("denied camera permission is reported", async ({ page }) => {
  await page.addInitScript(denyCamera);
  await page.goto("./tools/camera/");
  await page.locator("#start").click();
  await expect(page.locator("#controls")).toHaveText("getUserMedia failed: Permission denied");
  await expect(page.locator("#capture")).toBeDisabled();
});
