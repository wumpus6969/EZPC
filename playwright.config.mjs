import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  retries: process.env.CI ? 1 : 0, // A test that passes only the second time is listed as flaky in the CI log.
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  use: { baseURL: "http://127.0.0.1:4173" },
  webServer: { command: "node scripts/serve.mjs", url: "http://127.0.0.1:4173", reuseExistingServer: !process.env.CI },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 900 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    // The other two engines run in CI, once each: npx playwright install firefox webkit
    ...(process.env.EZPC_ALL_BROWSERS ? [{ name: "firefox", use: { ...devices["Desktop Firefox"], launchOptions: { firefoxUserPrefs: { "webgl.force-enabled": true } } } }, { name: "webkit", use: { ...devices["iPhone 15"], defaultBrowserType: "webkit" } }] : []),
  ],
});
