import { defineConfig } from '@playwright/test';

/**
 * Runs against the app you already have running: the backend on :8080 (dev profile, model reachable) and
 * `npm start` in frontend/ on :4200, with the demo data from `node scripts/seed-demo.mjs`.
 *
 * Tests run one at a time: some switch the backend's global AI fault mode, and AI calls share one model.
 * By default the installed Google Chrome is used, so no browser download is needed. Set E2E_CHANNEL=msedge for Edge,
 * or E2E_CHANNEL=chromium after `npx playwright install chromium`.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:4200',
    channel: process.env.E2E_CHANNEL ?? 'chrome',
    headless: true,
    viewport: { width: 1400, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
