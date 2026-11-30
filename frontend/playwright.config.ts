import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests against a running site (default: the Docker site). No API keys and no paid calls are needed.
 * Start it first, or pass E2E_BASE_URL. WebGL is rendered in software so the tests also run without a graphics card.
 */
export default defineConfig({
  testDir: "e2e",
  // software rendering on a small CI machine can block the page for 20 s per click
  timeout: process.env.CI ? 300_000 : 120_000,
  expect: { timeout: process.env.CI ? 60_000 : 20_000 },
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["github"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: process.env.CI ? "on-first-retry" : "retain-on-failure",
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
    // E2E_CHANNEL=chrome uses the installed browser instead of Playwright's own download.
    channel: process.env.E2E_CHANNEL,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, channel: process.env.E2E_CHANNEL } }],
});
