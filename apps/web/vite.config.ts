import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { quincestoneBrand } from "@quincestone/config/build";

export default defineConfig({
  // Brand edition is chosen at build time: QS_BRAND unset keeps QVS 3 production output; QS_BRAND=qvs4 builds the candidate.
  plugins: [react(), quincestoneBrand()],
  build: { sourcemap: true },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./test/setup.ts",
  },
});
