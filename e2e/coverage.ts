import type { CoverageReportOptions } from "monocart-coverage-reports";

/**
 * E2E coverage gate. The e2e build is Istanbul-instrumented (ASTROSTM_E2E_COVERAGE=1),
 * so counters are exact and merge cleanly across tests, pages and workers.
 */
// Floors set just below the measured level; raise them as coverage grows, never lower them.
// 2026-11-29 (control page + network box): lines 95.7, statements 92.7, functions 91.8, branches 78.4.
// Remaining gaps are defensive error paths that unit tests cover at 100 %.
export const E2E_THRESHOLDS = { lines: 95, statements: 92, functions: 90, branches: 78 };

export const coverageOptions: CoverageReportOptions = {
  name: "astrostm e2e coverage",
  outputDir: "./coverage-e2e",
  reports: ["console-details", "html", "lcovonly"],
};
