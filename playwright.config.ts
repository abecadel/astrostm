import { defineConfig, devices } from "@playwright/test";

const CI = !!process.env.CI;

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/coverage-setup.ts",
  globalTeardown: "./e2e/coverage-teardown.ts",
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: "http://localhost:4173/astrostm/",
    trace: "off",
    timezoneId: "Europe/Warsaw",
    locale: "en-GB",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        permissions: ["camera", "clipboard-read", "clipboard-write"],
        launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
      },
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], permissions: ["camera"],
        launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } },
    },
  ],
  webServer: [
    {
      command: "ASTROSTM_E2E_COVERAGE=1 npm run build && npm run preview -w app -- --port 4173 --strictPort",
      url: "http://localhost:4173/astrostm/",
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
    { command: "npx tsx e2e/servers.ts", url: "http://127.0.0.1:4180/health", reuseExistingServer: !CI },
  ],
});
