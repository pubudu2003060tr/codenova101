import { expect, test } from '@playwright/test';
import { NIMAL, PASSWORD, RITA, publicJobId, signIn } from './helpers';

test.describe('Accounts', () => {
  test('logging in from a job page returns to that job', async ({ page, request }) => {
    const id = await publicJobId(request, 'DevOps Engineer');
    await page.goto(`/jobs/${id}`);
    await page.getByRole('link', { name: 'Log in to apply' }).click();

    await page.locator('#email').fill(NIMAL);
    await page.locator('#password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Log in' }).click();

    await expect(page).toHaveURL(new RegExp(`/jobs/${id}$`));
    await expect(page.getByRole('heading', { name: 'DevOps Engineer' })).toBeVisible();
  });

  test('signing up from a job page returns to that job', async ({ page, request }) => {
    const id = await publicJobId(request, 'DevOps Engineer');
    await page.goto(`/jobs/${id}`);
    await page.getByRole('link', { name: 'Create a free account' }).click();
    await expect(page).toHaveURL(/\/applicant\/register\?returnUrl=/);

    // A new synthetic test account on the local database.
    await page.locator('#name').fill('E2E Test Applicant');
    await page.locator('#email').fill(`e2e-${Date.now()}@demo.test`);
    await page.locator('#password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign up' }).click();

    await expect(page).toHaveURL(new RegExp(`/jobs/${id}$`));
    await expect(page.getByRole('button', { name: 'Apply for this job' })).toBeVisible();
  });

  test('a wrong password shows an error inside the form', async ({ page }) => {
    await page.goto('/applicant/login');
    await page.locator('#email').fill(NIMAL);
    await page.locator('#password').fill('wrong-password-123');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.locator('.form-error')).toBeVisible();
    await expect(page).toHaveURL(/\/applicant\/login/);
  });

  test('a recruiter is sent away from applicant pages and cannot apply', async ({ page, request }) => {
    await signIn(page, request, RITA);
    await page.goto('/applicant/cvs');
    await expect(page).toHaveURL(/\/recruiter/);

    const id = await publicJobId(request, 'DevOps Engineer');
    await page.goto(`/jobs/${id}`);
    await expect(page.getByText('You are signed in as a recruiter.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Apply for this job' })).toHaveCount(0);
  });
});
