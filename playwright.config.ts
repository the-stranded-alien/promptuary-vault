import { defineConfig } from "@playwright/test";

// Runs against the production build (npm run build first), in real Chrome.
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000, // axe is slow on a busy machine
  retries: process.env.CI ? 1 : 0,
  fullyParallel: true,
  workers: 4,
  use: { actionTimeout: 15_000, baseURL: "http://127.0.0.1:4320", channel: "chrome", serviceWorkers: "block", viewport: { width: 1280, height: 860 } },
  webServer: { command: "node scripts/serve-out.mjs 4320", url: "http://127.0.0.1:4320", reuseExistingServer: !process.env.CI },
});
