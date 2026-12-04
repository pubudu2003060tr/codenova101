import { expect, test } from '@playwright/test';
import { Auth, RITA, ownJobId, signIn } from './helpers';

test.describe('Recruiter workspace (Rita)', () => {
  let rita: Auth;
  let backendJob: string;

  test.beforeEach(async ({ page, request }) => {
    rita = await signIn(page, request, RITA);
    backendJob = await ownJobId(request, rita, 'Backend Engineer (Java)');
  });

  test('jobs list shows drafts, published and closed jobs', async ({ page }) => {
    await page.goto('/recruiter/jobs');
    for (const title of ['Backend Engineer (Java)', 'Frontend Developer (Angular)', 'Data Analyst', 'QA Engineer']) {
      await expect(page.getByText(title).first()).toBeVisible();
    }
  });

  test('applications table shows contact details and the CV file', async ({ page }) => {
    await page.goto(`/recruiter/jobs/${backendJob}/applications`);
    const ayesha = page.getByRole('row', { name: /Ayesha Silva/ });
    await expect(ayesha.getByRole('link', { name: 'Email Ayesha Silva' })).toBeVisible();
    await expect(ayesha.getByRole('link', { name: 'Call Ayesha Silva' })).toBeVisible();
    await expect(ayesha.getByText('cv-ayesha-strong.txt')).toBeVisible();
    await expect(ayesha.getByRole('link', { name: 'View evaluation' })).toBeVisible();
  });

  test('a failed status change puts the menu back to the saved status', async ({ page }) => {
    await page.goto(`/recruiter/jobs/${backendJob}/applications`);
    const select = page.getByLabel('Status of Ayesha Silva');
    const saved = await select.inputValue();
    const other = saved === 'REJECTED' ? 'SHORTLISTED' : 'REJECTED';

    await page.route('**/api/recruiter/applications/*/status', (route) =>
      route.fulfill({ status: 404, json: { code: 'NOT_FOUND', message: 'Application was not found.', details: {} } }));
    await select.selectOption(other);

    await expect(page.locator('.toast-error')).toContainText('Application was not found.');
    await expect(select).toHaveValue(saved);
  });

  test('candidates page lists the evaluated CVs with coverage', async ({ page }) => {
    await page.goto(`/recruiter/jobs/${backendJob}/candidates`);
    for (const name of [/AYESHA SILVA/i, /NIMAL FERNANDO/i, /KASUN PERERA/i]) {
      await expect(page.getByText(name).first()).toBeVisible();
    }
    await expect(page.getByText(/\d+%/).first()).toBeVisible();
  });

  test('comparison page shows the matrix and a recommendation', async ({ page }) => {
    await page.goto(`/recruiter/jobs/${backendJob}/comparison`);
    await expect(page.getByRole('heading', { name: 'No comparisons yet' })).toHaveCount(0);
    await expect(page.getByText(/AYESHA SILVA/i).first()).toBeVisible();
    await expect(page.getByText(/recommend/i).first()).toBeVisible();
  });

  test('knowledge graph shows related skills for a selected skill', async ({ page }) => {
    await page.goto(`/recruiter/jobs/${backendJob}/graph`);
    await expect(page.getByText('Grey dashed line = related skills (suggested by AI)')).toBeVisible();
    await page.getByText('Skill', { exact: true }).click();
    await page.locator('#focus').selectOption({ label: 'Spring Boot' });

    const details = page.locator('app-graph-details');
    await expect(details.getByRole('heading', { name: 'Spring Boot' })).toBeVisible();
    await expect(details.getByRole('heading', { name: 'Related skills' })).toBeVisible();
    await expect(details.getByText('Java', { exact: true })).toBeVisible();
  });
});
