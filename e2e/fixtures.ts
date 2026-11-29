import { test as base, expect, type Page } from "@playwright/test";
import { CoverageReport } from "monocart-coverage-reports";
import { coverageOptions } from "./coverage";

const KEY = "__astrostm_cov_";

/**
 * Collect Istanbul counters from every app page a test touches. Counters of pages
 * we navigate away from are stashed in localStorage on `pagehide` (synchronous),
 * then gathered with the live page's counters at the end of the test.
 */
export const test = base.extend<{ autoCoverage: void }>({
  autoCoverage: [
    async ({ context }, use) => {
      await context.addInitScript((key) => {
        addEventListener("pagehide", () => {
          const cov = (window as unknown as { __coverage__?: unknown }).__coverage__;
          if (cov) try { localStorage.setItem(key + Date.now() + Math.random(), JSON.stringify(cov)); } catch { /* quota */ }
        });
      }, KEY);
      await use();
      const report = new CoverageReport(coverageOptions);
      for (const page of context.pages()) await collect(page, report);
    },
    { auto: true },
  ],
});

async function collect(page: Page, report: CoverageReport) {
  if (page.isClosed() || !page.url().startsWith("http://localhost:4173/")) return;
  const items = await page
    .evaluate((key) => {
      const out: string[] = [];
      const live = (window as unknown as { __coverage__?: unknown }).__coverage__;
      if (live) out.push(JSON.stringify(live));
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i)!;
        if (k.startsWith(key)) { out.push(localStorage.getItem(k)!); localStorage.removeItem(k); }
      }
      return out;
    }, KEY)
    .catch(() => [] as string[]);
  for (const json of items) await report.add(JSON.parse(json));
}

export { expect };
