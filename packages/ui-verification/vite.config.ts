import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { quincestoneBrand } from "@quincestone/config/build";

// The kitchen sink always renders the QVS 4 candidate: it exists to verify that foundation, not production branding.
export default defineConfig({
  root: "kitchen-sink",
  publicDir: "public",
  plugins: [react(), quincestoneBrand({ env: { QS_BRAND: "qvs4" } })],
  build: { outDir: "../dist", emptyOutDir: true },
  preview: { port: 4317, strictPort: true, host: "127.0.0.1" },
});
