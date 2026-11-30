import { resolve } from "node:path";
import { defineConfig } from "vite";
import istanbul from "vite-plugin-istanbul";

const e2eCoverage = process.env.ASTROSTM_E2E_COVERAGE === "1";

// Served from https://abecadel.github.io/astrostm/ (see docs/90-decisions/0002-project-choices.md).
export default defineConfig({
  base: process.env.ASTROSTM_BASE ?? "/astrostm/",
  plugins: e2eCoverage
    ? [
        // E2E-only build: instrument sources so Playwright can collect exact, mergeable coverage.
        istanbul({
          cwd: resolve(__dirname, ".."),
          include: ["app/src/**/*.ts", "packages/protocol/src/**/*.ts", "packages/astro/src/**/*.ts", "packages/sim/src/**/*.ts", "packages/planner/src/**/*.ts"],
          exclude: ["**/*.test.ts", "node_modules"],
          extension: [".ts"],
          forceBuildInstrument: true,
          requireEnv: false,
        }),
      ]
    : [],
  build: {
    outDir: "dist",
    sourcemap: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        camera: resolve(__dirname, "tools/camera/index.html"),
        link: resolve(__dirname, "tools/link/index.html"),
        control: resolve(__dirname, "tools/control/index.html"),
      },
    },
  },
});
