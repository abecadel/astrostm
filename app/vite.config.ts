import { resolve } from "node:path";
import { defineConfig } from "vite";

// Served from https://abecadel.github.io/astrostm/ (see docs/90-decisions/0002-project-choices.md).
export default defineConfig({
  base: process.env.ASTROSTM_BASE ?? "/astrostm/",
  build: {
    outDir: "dist",
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        camera: resolve(__dirname, "tools/camera/index.html"),
        link: resolve(__dirname, "tools/link/index.html"),
      },
    },
  },
});
