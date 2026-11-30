import { expect, test } from "./fixtures";

test("home page links to the bench tools", async ({ page }) => {
  await page.goto("./");
  await expect(page).toHaveTitle("astrostm — tonight");
  await page.getByRole("link", { name: /Camera diagnostics/ }).click();
  await expect(page).toHaveTitle(/Camera diagnostics/);
  await page.getByRole("link", { name: "astrostm" }).click();
  await page.getByRole("link", { name: /Link test/ }).click();
  await expect(page).toHaveTitle(/Link test/);
});

test("red night mode toggles and persists across pages and reloads", async ({ page }) => {
  await page.goto("./");
  const html = page.locator("html");
  await expect(html).not.toHaveClass(/night/);
  await page.getByRole("button", { name: /red night mode/ }).click();
  await expect(html).toHaveClass(/night/);
  await page.reload();
  await expect(html).toHaveClass(/night/);
  await page.goto("./tools/link/");
  await expect(html).toHaveClass(/night/);
  await page.getByRole("button", { name: /red night mode/ }).click();
  await expect(html).not.toHaveClass(/night/);
});
