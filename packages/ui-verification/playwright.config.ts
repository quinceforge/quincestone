import { defineConfig, devices } from "@playwright/test";

// Chromium, Firefox and WebKit. WebKit is the Safari engine proxy: it runs Apple's WebKit engine on Linux,
// not Safari on macOS or iOS, so Safari-specific UI (tab strip, VoiceOver) is verified manually (see README).
// Visual baselines are generated in mcr.microsoft.com/playwright:v1.61.1-noble so local and CI rendering match.
export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.001, animations: "disabled", caret: "hide", scale: "css" } },
  use: { baseURL: "http://127.0.0.1:4317", trace: "retain-on-failure" },
  webServer: { command: "pnpm kitchen-sink:build && pnpm kitchen-sink:serve", url: "http://127.0.0.1:4317", reuseExistingServer: !process.env.CI, timeout: 120_000 },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
