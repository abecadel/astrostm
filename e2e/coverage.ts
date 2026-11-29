import type { CoverageReportOptions } from "monocart-coverage-reports";

/**
 * E2E coverage gate. The e2e build is Istanbul-instrumented (ASTROSTM_E2E_COVERAGE=1),
 * so counters are exact and merge cleanly across tests, pages and workers.
 */
// Floors set just below the measured level (2026-11-29: lines 96.7, statements 93.3, functions 89.3,
// branches 78.6). Raise them as coverage grows; never lower them. Remaining gaps are defensive
// error paths (not-connected sends, unknown transport) that unit tests cover at 100 %.
export const E2E_THRESHOLDS = { lines: 95, statements: 92, functions: 88, branches: 77 };

export const coverageOptions: CoverageReportOptions = {
  name: "astrostm e2e coverage",
  outputDir: "./coverage-e2e",
  reports: ["console-details", "html", "lcovonly"],
};
