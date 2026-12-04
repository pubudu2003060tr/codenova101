import { defineConfig } from '@playwright/test';

/**
 * The demo tour: one long, visible walk through the app at human speed (see tour/demo-tour.spec.ts).
 * Needs the same running app as the tests, and the AI model, because the tour creates real data.
 * TOUR_SLOWMO changes the pause between actions (milliseconds, default 350).
 */
export default defineConfig({
  testDir: './tour',
  outputDir: './test-results-tour',
  workers: 1,
  timeout: 45 * 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:4200',
    channel: process.env.E2E_CHANNEL ?? 'chrome',
    headless: false,
    viewport: { width: 1400, height: 860 },
    launchOptions: { slowMo: Number(process.env.TOUR_SLOWMO ?? 350) },
    video: 'on',
  },
});
