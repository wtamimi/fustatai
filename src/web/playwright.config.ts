import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests against the real app: `npm run test:browser`, see docs/developer/testing.md.
 * They start their own service (a fresh database, port 8100) and web app (port 3100), so yours can keep running.
 */
const WEB = "http://localhost:3100";
const SERVICE = "http://127.0.0.1:8100";
const inCI = !!process.env.CI;

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true, // every test makes its own account
  workers: inCI ? 2 : 3,
  forbidOnly: inCI,
  reporter: inCI ? [["github"], ["list"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
    baseURL: WEB,
    actionTimeout: 15_000,
    trace: "retain-on-failure",
    // For a Chrome you already have, where Playwright can't download its own.
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined },
  },
  webServer: [
    {
      command: "uv run tests/browser_service.py",
      cwd: "../orchestrator",
      url: SERVICE,
      timeout: 60_000,
      reuseExistingServer: !inCI,
    },
    {
      command: "npm run build && npx next start -H 127.0.0.1 -p 3100",
      url: `${WEB}/login`,
      env: { ORCHESTRATOR_API_URL: `${SERVICE}/api/v1`, COOKIE_SECURE: "false" },
      timeout: 240_000,
      reuseExistingServer: !inCI,
    },
  ],
});
