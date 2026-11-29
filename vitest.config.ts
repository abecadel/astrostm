import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.ts", "app/test/**/*.test.ts", "firmware/**/*.test.ts"],
    environmentMatchGlobs: [["app/test/**", "jsdom"]],
    restoreMocks: true,
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: ["packages/*/src/**/*.ts", "app/src/**/*.ts"],
      exclude: ["**/*.test.ts"],
      reporter: ["text", "html", "lcov"],
      // Project policy: every line, branch, function and statement is covered.
      thresholds: { 100: true },
    },
  },
});
