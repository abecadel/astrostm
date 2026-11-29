import { CoverageReport } from "monocart-coverage-reports";
import { coverageOptions } from "./coverage";

export default async function globalSetup() {
  new CoverageReport(coverageOptions).cleanCache();
}
