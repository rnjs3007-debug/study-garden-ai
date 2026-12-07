import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// Live tests can show one-use connection codes: disable automatic ARIA snapshots.
process.env.PLAYWRIGHT_NO_COPY_PROMPT = "1";

export default defineConfig({
  testDir: "./tests/e2e",
  // 운영 DB면 시작 전에 멈춘다(scripts/test-db-guard.mjs).
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: "http://127.0.0.1:3100", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
    // 태블릿(2026-12-07 추가). WebKit(아이패드 사파리)은 설치돼 있지 않아 Chromium 태블릿으로 검사한다.
    { name: "tablet-chromium", use: { ...devices["Galaxy Tab S4"] } },
  ],
  webServer: {
    command: "npm run start -- --port 3100",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    timeout: 60000,
  },
});
