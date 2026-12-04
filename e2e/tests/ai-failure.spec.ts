import { expect, test } from '@playwright/test';
import { Auth, NIMAL, setFaultMode, signIn } from './helpers';

/**
 * Acceptance workflow 5 in the browser: the model fails, the user sees a clear message and Retry, earlier results
 * stay, and Retry completes once the model works again. Uses the real model for the retry (tagged @ai: skip it with
 * `npm run test:fast`). It creates one 4-week roadmap for Nimal each run.
 */
test.describe('AI failure handling @ai', () => {
  let nimal: Auth;

  test.afterEach(async ({ request }) => {
    if (nimal) {
      await setFaultMode(request, nimal, 'NONE');
    }
  });

  test('a failed roadmap shows a clear message, keeps earlier results and can be retried', async ({ page, request }) => {
    test.setTimeout(240_000);
    nimal = await signIn(page, request, NIMAL);

    await page.goto('/applicant/analyses');
    await page.getByText('Backend Engineer (Java)').first().click();
    await expect(page.getByRole('heading', { name: 'Upskilling roadmap' })).toBeVisible();
    const earlier = page.getByText('12-week roadmap');
    await expect(earlier.first()).toBeVisible();

    await setFaultMode(request, nimal, 'UNAVAILABLE');
    await page.getByText('4 weeks', { exact: true }).click();
    await page.getByRole('button', { name: 'Generate 4-week roadmap' }).click();

    await expect(page).toHaveURL(/\/applicant\/roadmaps\/[a-f0-9]+$/);
    const failed = page.locator('.status-failed');
    await expect(failed).toContainText('Failed', { timeout: 60_000 });
    await expect(failed).toContainText('AI analysis is temporarily unavailable. Please retry.');
    await expect(page.locator('.toast-error')).toHaveCount(0);

    // The app is still up and the earlier roadmap is unchanged.
    await page.goBack();
    await expect(earlier.first()).toBeVisible();
    await page.goForward();

    await setFaultMode(request, nimal, 'NONE');
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.locator('.status-failed')).toHaveCount(0, { timeout: 180_000 });
    await expect(page.locator('.disclaimer').first()).toBeVisible({ timeout: 180_000 });
    await expect(page.getByRole('heading', { name: '4-week roadmap' })).toBeVisible();
  });
});
