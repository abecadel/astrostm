import { CoverageReport } from "monocart-coverage-reports";
import { coverageOptions, E2E_THRESHOLDS } from "./coverage";

export default async function globalTeardown() {
  const results = await new CoverageReport(coverageOptions).generate();
  if (!results) throw new Error("e2e coverage: no data collected");
  const summary = results.summary as unknown as Record<string, { pct: number }>;
  const failed = Object.entries(E2E_THRESHOLDS).filter(([k, min]) => summary[k]!.pct < min);
  if (failed.length) {
    throw new Error(`e2e coverage below threshold: ${failed.map(([k, min]) => `${k} ${summary[k]!.pct}% < ${min}%`).join(", ")}`);
  }
}
