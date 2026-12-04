import { expect, test } from '@playwright/test';
import { NIMAL, publicJobId, signIn } from './helpers';

test.describe('Applicant workspace (Nimal)', () => {
  test.beforeEach(async ({ page, request }) => {
    await signIn(page, request, NIMAL);
  });

  test('My CVs shows the uploaded CV as completed', async ({ page }) => {
    await page.goto('/applicant/cvs');
    await expect(page.getByText('cv-nimal-backend.txt').first()).toBeVisible();
    await expect(page.getByText('Completed').first()).toBeVisible();
  });

  test('gap analysis shows coverage, matches with evidence and CV advice', async ({ page }) => {
    await page.goto('/applicant/analyses');
    await page.getByText('Backend Engineer (Java)').first().click();
    await expect(page).toHaveURL(/\/applicant\/analyses\/[a-f0-9]+$/);
    await expect(page.getByText(/\d+%/).first()).toBeVisible();
    await expect(page.getByText('How to present your CV')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Upskilling roadmap' })).toBeVisible();
  });

  test('roadmap page shows the timeframe and the disclaimer', async ({ page }) => {
    await page.goto('/applicant/roadmaps');
    await page.getByText('12-week roadmap').first().click();
    await expect(page.getByRole('heading', { name: '12-week roadmap' })).toBeVisible();
    await expect(page.locator('.disclaimer').first()).toBeVisible();
  });

  test('roadmap map: a skill opens its details and can be marked as learned', async ({ page }) => {
    await page.goto('/applicant/roadmaps');
    await page.getByText('12-week roadmap').first().click();
    await expect(page.getByText(/^0 of \d+ skills learned$/)).toBeVisible();

    const skill = page.locator('app-roadmap-skill-card').first();
    const name = (await skill.locator('strong').textContent())!.trim();
    await skill.click();
    const panel = page.getByRole('dialog');
    await expect(panel.getByRole('heading', { name })).toBeVisible();
    await panel.getByRole('button', { name: 'Mark as learned' }).click();
    await expect(page.getByText(/^1 of \d+ skills learned$/)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(skill.getByRole('img', { name: 'Learned' })).toBeVisible();
  });

  test('My applications lists the applications with their status', async ({ page }) => {
    await page.goto('/applicant/applications');
    await expect(page.getByText(/Backend Engineer \(Java\)/).first()).toBeVisible();
    await expect(page.getByText(/DevOps Engineer/).first()).toBeVisible();
  });

  test('apply dialog preselects a ready CV and enables Send', async ({ page, request }) => {
    const id = await publicJobId(request, 'Frontend Developer (Angular)');
    await page.goto(`/jobs/${id}`);
    await page.getByRole('button', { name: 'Apply for this job' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('cv-nimal-backend.txt')).toBeVisible();
    await expect(dialog.getByRole('radio').first()).toBeChecked();
    await expect(dialog.getByRole('button', { name: 'Send application' })).toBeEnabled();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  });

  test('a CV that is still being read cannot be sent', async ({ page, request }) => {
    const pending = {
      id: 'e2e-pending-cv', status: 'PROCESSING', error: null, fileName: 'still-reading.pdf',
      uploadedAt: new Date().toISOString(), textTruncated: false, profile: null, securityFlags: [], timelineFlags: [],
    };
    await page.route((url) => url.pathname === '/api/cvs', (route) =>
      route.fulfill({ json: { items: [pending], page: 0, size: 20, total: 1 } }));
    await page.route('**/api/cvs/e2e-pending-cv', (route) => route.fulfill({ json: pending }));

    const id = await publicJobId(request, 'Frontend Developer (Angular)');
    await page.goto(`/jobs/${id}`);
    await page.getByRole('button', { name: 'Apply for this job' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('still-reading.pdf')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Send application' })).toBeDisabled();
  });

  test('applying to a job that just closed hides the Apply button', async ({ page, request }) => {
    // The backend answers as if the recruiter closed the job a moment ago; no application is created.
    await page.route('**/api/applications', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 409, json: { code: 'JOB_CLOSED', message: 'This job is no longer accepting applications.', details: {} } })
        : route.continue());

    const id = await publicJobId(request, 'Frontend Developer (Angular)');
    await page.goto(`/jobs/${id}`);
    await page.getByRole('button', { name: 'Apply for this job' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Send application' }).click();
    await expect(dialog.getByText('This job is no longer accepting applications.')).toBeVisible();

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByText('This job no longer accepts applications.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Apply for this job' })).toHaveCount(0);
  });

  test('profile: a link without http is blocked, and server link errors show under the field', async ({ page }) => {
    await page.goto('/applicant/profile');
    const link = page.getByRole('textbox', { name: 'Link 1' });
    await expect(link).toHaveValue(/^https:\/\//);

    await link.fill('github.com/nimal');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Start with http:// or https://')).toBeVisible();

    // The server rejects the first link: its message belongs under that field, not at the top of the form.
    let saved = false;
    await page.route('**/api/me', (route) => {
      if (route.request().method() !== 'PUT') {
        return route.continue();
      }
      saved = true;
      return route.fulfill({
        status: 400,
        json: { code: 'VALIDATION_ERROR', message: 'Check the highlighted fields.', details: { 'links[0]': 'This link is not allowed.' } },
      });
    });
    await link.fill('https://example.com/nimal');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('This link is not allowed.')).toBeVisible();
    expect(saved).toBe(true);
  });
});
