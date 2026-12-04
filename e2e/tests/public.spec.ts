import { expect, test } from '@playwright/test';
import { NIMAL, RITA, errorToasts, login, ownJobId, publicJobId } from './helpers';

test.describe('Public site (guest)', () => {
  test('home page lists open jobs and hiring companies', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Backend Engineer (Java)').first()).toBeVisible();
    await expect(page.getByText('TechNova Solutions').first()).toBeVisible();
  });

  test('job search filters through the URL and shows an empty state', async ({ page }) => {
    await page.goto('/jobs?q=Angular');
    await expect(page.getByText('Frontend Developer (Angular)').first()).toBeVisible();
    await expect(page.getByText('Backend Engineer (Java)')).toHaveCount(0);

    await page.goto('/jobs?q=zzqq-no-such-job');
    await expect(page.getByRole('heading', { name: 'No jobs match your search' })).toBeVisible();
  });

  test('job details: "All jobs" goes back to the job list', async ({ page, request }) => {
    const id = await publicJobId(request, 'Backend Engineer (Java)');
    await page.goto(`/jobs/${id}`);
    await expect(page.getByRole('heading', { name: 'Backend Engineer (Java)' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Log in to apply' })).toHaveAttribute('href', new RegExp(`returnUrl=%2Fjobs%2F${id}`));

    await page.getByRole('link', { name: 'All jobs' }).click();
    await expect(page).toHaveURL(/\/jobs$/);
  });

  test('a closed job shows "not open" once, without an error toast', async ({ page, request }) => {
    const rita = await login(request, RITA);
    const id = await ownJobId(request, rita, 'QA Engineer');
    await page.goto(`/jobs/${id}`);
    await expect(page.getByRole('heading', { name: 'This job is not open' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Browse open jobs' })).toHaveAttribute('href', '/jobs');
    await expect(errorToasts(page)).toHaveCount(0);
  });

  test('a server error on the job page offers Try again', async ({ page, request }) => {
    const id = await publicJobId(request, 'Backend Engineer (Java)');
    await page.route(`**/api/public/jobs/${id}`, (route) => route.abort());
    await page.goto(`/jobs/${id}`);
    await expect(page.getByText('Could not load the job')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'This job is not open' })).toHaveCount(0);

    await page.unroute(`**/api/public/jobs/${id}`);
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: 'Backend Engineer (Java)' })).toBeVisible();
  });

  test('companies list and company page', async ({ page }) => {
    await page.goto('/companies');
    await expect(page.getByText('CloudWave Labs').first()).toBeVisible();
    await page.getByText('TechNova Solutions').first().click();
    await expect(page.getByRole('heading', { name: 'TechNova Solutions' })).toBeVisible();
    await expect(page.getByText('Open roles')).toBeVisible();
    // Only published jobs are listed: not the draft or the closed one.
    await expect(page.getByText('Data Analyst')).toHaveCount(0);
    await expect(page.getByText('QA Engineer')).toHaveCount(0);
  });

  test('an unknown address shows the not-found page', async ({ page }) => {
    await page.goto('/no/such/page');
    await expect(page.getByRole('heading', { name: 'This page does not exist' })).toBeVisible();
  });

  test('applicant pages need a login', async ({ page, request }) => {
    await login(request, NIMAL); // the demo data exists
    await page.goto('/applicant/cvs');
    await expect(page).toHaveURL(/\/applicant\/login/);
  });
});
