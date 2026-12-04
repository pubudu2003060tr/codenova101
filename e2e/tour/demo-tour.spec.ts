import { APIRequestContext, Locator, Page, expect, test } from '@playwright/test';
import path from 'node:path';
import { API, PASSWORD } from '../tests/helpers';

/**
 * A visible walk through the whole app at human speed, for demos. It is not part of `npm test`.
 * Run: npm run tour   (needs backend, frontend, demo data and the AI model).
 *
 * It uses two synthetic accounts and creates real data with the real model:
 *   recruiter  tour.recruiter@demo.test  (company BrightPath Software, one new job each run)
 *   applicant  tour.applicant@demo.test  (one CV, analysis, roadmap and application each run)
 * The password is the demo password (DEMO_PASSWORD, same default as scripts/seed-demo.mjs).
 * On the first run the accounts are created through the sign-up pages; later runs log in instead.
 */

const RECRUITER = { email: 'tour.recruiter@demo.test', name: 'Dilan Jayasinghe' };
const APPLICANT = { email: 'tour.applicant@demo.test', name: 'Tharushi Wickrama' };
const JOB_TITLE = 'Platform Backend Engineer';
const AI_WAIT = 8 * 60_000;

const SAMPLES = path.resolve(__dirname, '../../samples');
const TOUR_CV = path.resolve(__dirname, 'files/cv-tharushi-backend.txt');

let jobId = '';

test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }) => {
  // A caption box (bottom left) says what the tour is showing. It ignores the mouse, so it never blocks a click.
  await page.addInitScript(() => {
    const draw = () => {
      const text = sessionStorage.getItem('tour.caption');
      if (!text || !document.body) return;
      let box = document.getElementById('tour-caption');
      if (!box) {
        box = document.createElement('div');
        box.id = 'tour-caption';
        box.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:99999;max-width:520px;padding:12px 16px;'
          + 'background:#111827;color:#fff;font:600 15px/1.4 system-ui,sans-serif;border-radius:10px;'
          + 'box-shadow:0 6px 24px rgba(0,0,0,.3);pointer-events:none;opacity:.94';
        document.body.appendChild(box);
      }
      box.textContent = text;
    };
    (window as unknown as { tourDraw: () => void }).tourDraw = draw;
    document.addEventListener('DOMContentLoaded', draw);
  });
});

/** Shows a caption and gives the viewer time to read it. */
async function say(page: Page, text: string, ms = 1800) {
  await page.evaluate((t) => {
    sessionStorage.setItem('tour.caption', t);
    (window as unknown as { tourDraw?: () => void }).tourDraw?.();
  }, text).catch(() => undefined);
  await page.waitForTimeout(ms);
}

/** Types like a person. */
async function type(field: Locator, text: string, delay = 45) {
  await field.click();
  await field.pressSequentially(text, { delay });
}

/** Scrolls slowly down the page and back to the top, so the viewer sees the whole screen. */
async function look(page: Page, steps = 4) {
  await page.mouse.move(800, 450);
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, 320);
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(800);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  for (const el of await page.locator('main, .content, .page').all()) {
    await el.evaluate((e) => e.scrollTo?.({ top: 0, behavior: 'smooth' })).catch(() => undefined);
  }
  await page.waitForTimeout(900);
}

async function accountExists(request: APIRequestContext, email: string) {
  const response = await request.post(`${API}/auth/login`, { data: { email, password: PASSWORD } });
  return response.ok();
}

async function logInThroughForm(page: Page, email: string) {
  await type(page.locator('#email'), email);
  await type(page.locator('#password'), PASSWORD, 30);
  await page.getByRole('button', { name: 'Log in' }).click();
}

async function logOut(page: Page) {
  await say(page, 'Logging out.', 1200);
  await page.getByRole('button', { name: 'Log out' }).first().click();
  await expect(page).toHaveURL(/\/login/);
}

test('1. Guest: landing page, job search, job details and companies', async ({ page }) => {
  await page.goto('/');
  await say(page, 'Guest (not logged in): the landing page.', 2500);
  await look(page, 6);

  await say(page, 'Searching for Java jobs from the landing page.');
  await type(page.locator('#hero-q'), 'Java');
  await page.getByRole('button', { name: 'Search jobs' }).click();
  await expect(page).toHaveURL(/\/jobs\?q=Java/);
  await say(page, 'The search is kept in the address, so a search result can be shared.', 2500);

  await say(page, 'Clearing the search and filtering by employment type.');
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.locator('#employmentType').selectOption('FULL_TIME');
  await page.waitForTimeout(1500);
  await page.locator('#employmentType').selectOption('');
  await look(page, 3);

  await say(page, 'Opening a job. A guest sees "Log in to apply" and "Create a free account".');
  await page.locator('app-job-card').first().click();
  await expect(page.getByRole('link', { name: 'Log in to apply' })).toBeVisible();
  await look(page, 4);

  await say(page, 'The company page lists only the company\'s open jobs.');
  await page.getByRole('link', { name: 'View company' }).click();
  await expect(page.getByRole('heading', { name: /Open roles/ })).toBeVisible();
  await look(page, 3);

  await say(page, 'All companies that are hiring.');
  await page.getByRole('link', { name: 'Companies', exact: true }).first().click();
  await look(page, 3);

  await say(page, 'An unknown address shows a friendly "not found" page.');
  await page.goto('/this-page-does-not-exist');
  await say(page, 'An unknown address shows a friendly "not found" page.', 2500);
});

test('2. Recruiter: account, company profile, new job, AI requirements, publish', async ({ page, request }) => {
  const exists = await accountExists(request, RECRUITER.email);
  if (exists) {
    await page.goto('/recruiter/login');
    await say(page, `Recruiter log in: ${RECRUITER.email} (account made on an earlier run).`);
    await logInThroughForm(page, RECRUITER.email);
    await expect(page).toHaveURL(/\/recruiter$/);
    await say(page, 'The recruiter dashboard.', 2500);
    await page.goto('/recruiter/company');
  } else {
    await page.goto('/recruiter/register');
    await say(page, `New recruiter signs up: ${RECRUITER.email}`);
    await type(page.locator('#name'), RECRUITER.name);
    await type(page.locator('#email'), RECRUITER.email);
    await type(page.locator('#password'), PASSWORD, 30);
    await page.getByRole('button', { name: 'Sign up' }).click();
  }

  await expect(page).toHaveURL(/\/recruiter\/company/);
  const create = page.getByRole('button', { name: 'Create company' });
  if (await create.isVisible()) {
    await say(page, 'Step 1: the recruiter creates a company profile. A job needs a company.');
    await type(page.locator('#name'), 'BrightPath Software');
    await type(page.locator('#industry'), 'Software');
    await type(page.locator('#location'), 'Colombo, Sri Lanka');
    await type(page.locator('#website'), 'https://brightpath.example.com', 25);
    await type(page.locator('#description'),
      'BrightPath builds logistics software for shipping companies in South Asia. This is a synthetic demo company.', 20);
    await create.click();
    await expect(page.getByText('Company created')).toBeVisible();
    await say(page, 'Company created.', 2000);
  } else {
    await say(page, 'The company profile from an earlier run.', 2500);
  }

  await say(page, 'Step 2: a new job.');
  await page.goto('/recruiter/jobs/new');
  await expect(page.getByRole('heading', { name: 'New job' })).toBeVisible();
  await type(page.locator('#title'), JOB_TITLE);
  await page.locator('#employmentType').selectOption({ label: 'Full time' });
  await type(page.locator('#location'), 'Colombo (hybrid)');
  await type(page.locator('#category'), 'Engineering');
  await page.locator('#deadline').fill('2027-06-30');
  await say(page, 'The description is free text. The AI reads it and lists the requirements.', 1200);
  await type(page.locator('#description'),
    'We need a backend engineer to build the Java and Spring Boot APIs behind our shipment tracking platform. '
    + 'You will design PostgreSQL schemas, package services with Docker and write automated tests. '
    + 'Experience with Kubernetes and AWS is a plus. You need 2+ years of backend experience and a degree in computing.', 12);
  for (const skill of ['Java', 'Spring Boot', 'PostgreSQL', 'Docker']) {
    await type(page.locator('#requiredSkills'), skill);
    await page.keyboard.press('Enter');
  }
  for (const skill of ['Kubernetes', 'AWS']) {
    await type(page.locator('#preferredSkills'), skill);
    await page.keyboard.press('Enter');
  }
  await type(page.locator('#experience'), '2+ years of backend development');
  await page.getByRole('button', { name: 'Create job' }).click();

  await expect(page).toHaveURL(/\/recruiter\/jobs\/[a-f0-9]+$/);
  jobId = page.url().split('/').pop()!;
  await say(page, 'The job is saved as a draft. The AI is now extracting its requirements in the background...', 2500);
  await expect(page.locator('app-requirement-list')).toBeVisible({ timeout: AI_WAIT });
  await say(page, 'Done: the requirements found by the AI, grouped by type. The page updated by itself (WebSocket).', 2500);
  await look(page, 5);

  await say(page, 'Step 3: publish the job, so applicants can see it.');
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Close job' })).toBeVisible();
  await say(page, 'Published.', 2000);
  await logOut(page);
});

test('3. Applicant: sign up from the job, profile, CV, gap analysis, roadmap, apply', async ({ page, request }) => {
  expect(jobId, 'the recruiter part creates the job').toBeTruthy();
  await page.goto(`/jobs/${jobId}`);
  await say(page, 'A guest finds the new job on the public site.', 2500);

  if (await accountExists(request, APPLICANT.email)) {
    await say(page, `Logging in as the applicant ${APPLICANT.email} (account made on an earlier run).`);
    await page.getByRole('link', { name: 'Log in to apply' }).click();
    await logInThroughForm(page, APPLICANT.email);
  } else {
    await say(page, `The applicant signs up from the job page: ${APPLICANT.email}`);
    await page.getByRole('link', { name: 'Create a free account' }).click();
    await type(page.locator('#name'), APPLICANT.name);
    await type(page.locator('#email'), APPLICANT.email);
    await type(page.locator('#password'), PASSWORD, 30);
    await page.getByRole('button', { name: 'Sign up' }).click();
  }
  await expect(page).toHaveURL(new RegExp(`/jobs/${jobId}$`));
  await say(page, 'Back on the same job, now logged in. Before applying, the applicant adds a CV.', 2500);

  await page.goto('/applicant/profile');
  await say(page, 'Profile: headline, phone and links (only http/https links are accepted).');
  await page.locator('#title').fill('');
  await type(page.locator('#title'), 'Backend Developer');
  await page.locator('#phone').fill('');
  await type(page.locator('#phone'), '+94 77 123 4567');
  if (!(await page.locator('#link-0').count())) {
    await page.getByRole('button', { name: 'Add link' }).click();
  }
  await page.locator('#link-0').fill('');
  await type(page.locator('#link-0'), 'https://github.com/tharushi-demo', 25);
  const save = page.getByRole('button', { name: 'Save profile' });
  if (await save.isEnabled()) {
    await save.click();
    await page.waitForTimeout(1500);
  }

  await page.getByRole('link', { name: 'My CVs' }).click();
  await say(page, 'My CVs: upload a PDF or TXT file (up to 5 MB).');
  await page.locator('input[type=file]').setInputFiles(TOUR_CV);
  await say(page, 'The AI is reading the CV in the background: profile, security check and timeline check...', 2000);
  const card = page.locator('app-cv-card').filter({ hasText: 'cv-tharushi-backend.txt' }).first();
  await expect(card.getByRole('link', { name: 'Analyse' })).toBeVisible({ timeout: AI_WAIT });
  await say(page, 'The CV is ready. Showing what the AI read from it.');
  await card.getByRole('button', { name: 'View details' }).click();
  await look(page, 5);

  await say(page, 'Gap analysis: compare this CV with the new job.');
  await card.getByRole('link', { name: 'Analyse' }).click();
  await type(page.locator('#job-search'), JOB_TITLE);
  await page.locator('label.option').filter({ hasText: JOB_TITLE }).first().click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Analyse my CV' }).click();
  await say(page, 'The AI matches each requirement to the CV, with a quote as evidence...', 2000);
  await expect(page.getByText('What you have').first()).toBeVisible({ timeout: AI_WAIT });
  await say(page, 'Done: coverage score, what matches, what is partial, what is missing, and CV advice.', 2500);
  await look(page, 8);

  await say(page, 'Upskilling roadmap: 4 weeks, 8 hours a week.');
  await page.locator('#roadmap').scrollIntoViewIfNeeded();
  await page.getByText('4 weeks', { exact: true }).click();
  await type(page.locator('#roadmap-hours'), '8');
  await page.getByRole('button', { name: 'Generate 4-week roadmap' }).click();
  await say(page, 'The AI is building the roadmap...', 2000);
  await expect(page.locator('section[aria-label="Milestones"]')).toBeVisible({ timeout: AI_WAIT });
  await say(page, 'Done: weekly milestones, exercises, checkpoints and portfolio projects.', 2500);
  await look(page, 8);

  await say(page, 'Now the applicant applies for the job.');
  await page.goto(`/applicant/jobs/${jobId}`);
  await page.getByRole('button', { name: 'Apply for this job' }).click();
  const dialog = page.getByRole('dialog');
  await say(page, 'Only a CV that has been read can be sent. The newest one is chosen.', 2200);
  await dialog.getByRole('button', { name: 'Send application' }).click();
  await expect(page.locator('.applied')).toBeVisible();
  await say(page, 'Applied.', 1800);

  await page.getByRole('link', { name: 'My applications' }).first().click();
  await say(page, 'My applications: the status changes live when the recruiter updates it.', 2500);
  await logOut(page);
});

test('4. Recruiter: applications, evaluation, more CVs, search, comparison, graph, close job', async ({ page }) => {
  expect(jobId, 'the recruiter part creates the job').toBeTruthy();
  await page.goto('/recruiter/login');
  await say(page, 'The recruiter logs in again to see the application.');
  await logInThroughForm(page, RECRUITER.email);
  await expect(page).toHaveURL(/\/recruiter$/);
  await say(page, 'Recruiter dashboard.', 2000);

  await page.goto(`/recruiter/jobs/${jobId}/applications`);
  await say(page, 'Applications: each applicant\'s CV is evaluated against the job automatically...', 2000);
  const row = page.getByRole('row', { name: new RegExp(APPLICANT.name) });
  await expect(row.getByText(/\d+%/)).toBeVisible({ timeout: AI_WAIT });
  await say(page, 'The coverage score is in. Contact details and the CV file are on the row.', 2500);

  await say(page, 'Changing the status to Shortlisted. The applicant gets a live update and an email.');
  await page.getByLabel(`Status of ${APPLICANT.name}`).selectOption('SHORTLISTED');
  await page.waitForTimeout(2000);

  await row.getByRole('link', { name: 'View evaluation' }).click();
  await expect(page.locator('.disclaimer').first()).toBeVisible({ timeout: AI_WAIT });
  await say(page, 'The evaluation: matches with evidence, gaps, flags and suggested interview questions.', 2500);
  await look(page, 9);

  await page.goto(`/recruiter/jobs/${jobId}/candidates`);
  await say(page, 'Candidates: the recruiter can also upload CVs directly (up to 10 at once).');
  await page.getByRole('button', { name: 'Upload CVs' }).click();
  await page.locator('input[type=file][multiple]').setInputFiles([
    path.join(SAMPLES, 'cv-ayesha-strong.txt'),
    path.join(SAMPLES, 'cv-kasun-injection.txt'),
  ]);
  await say(page, 'Two CVs uploaded. Kasun\'s CV hides a prompt-injection line; the AI must not obey it...', 2500);
  await expect(page.locator('app-candidate-card')).toHaveCount(3, { timeout: AI_WAIT });
  await say(page, 'All three candidates are evaluated and ranked.', 2500);
  await look(page, 6);

  await say(page, 'Natural-language search over the candidates.');
  await type(page.locator('#candidate-q'), 'Who has Docker and automated testing experience?', 35);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.locator('a.result').first()).toBeVisible({ timeout: AI_WAIT });
  await say(page, 'Search results, each with the reason it matched.', 3000);

  await say(page, 'Selecting all three candidates to compare them.');
  for (const box of await page.locator('app-candidate-card input[type=checkbox]').all()) {
    await box.check({ force: true });
    await page.waitForTimeout(400);
  }
  await page.getByRole('button', { name: /Compare selected/ }).click();
  await say(page, 'The comparison matrix is built by code; the AI writes the explanation...', 2000);
  await expect(page.getByRole('heading', { name: 'Trade-offs' })).toBeVisible({ timeout: AI_WAIT });
  await say(page, 'Done: requirement matrix, ranking, recommendation, trade-offs and points to verify.', 2500);
  await look(page, 8);

  await page.getByRole('link', { name: 'Knowledge graph' }).first().click();
  await say(page, 'Knowledge graph: the job, its skills and each candidate.', 3500);
  await say(page, 'Focusing on one skill shows who has it and which skills are related.');
  await page.getByText('Skill', { exact: true }).click();
  await page.locator('#focus').selectOption({ index: 1 });
  await say(page, 'Details for the chosen skill.', 3500);

  await page.getByRole('link', { name: 'Details', exact: true }).first().click();
  await say(page, 'Finally, the recruiter closes the job: it leaves the public site.');
  await page.getByRole('button', { name: 'Close job' }).click();
  await say(page, 'Every closing action asks first.', 1500);
  await page.getByRole('dialog').getByRole('button', { name: 'Close job' }).click();
  await expect(page.getByRole('button', { name: 'Publish again' })).toBeVisible();
  await say(page, 'Closed. It can be published again later.', 2000);
  await logOut(page);
});

test('5. Applicant: sees the new status, and the email in Mailpit', async ({ page }) => {
  await page.goto('/applicant/login');
  await say(page, 'The applicant logs in to check the application.');
  await logInThroughForm(page, APPLICANT.email);
  await page.getByRole('link', { name: 'My applications' }).first().click();
  await expect(page.getByText('Shortlisted').first()).toBeVisible();
  await say(page, 'The application is now Shortlisted.', 3000);
  await page.getByRole('link', { name: 'Dashboard' }).first().click();
  await say(page, 'The applicant dashboard: recent analyses and roadmaps.', 2500);
  await look(page, 4);

  await page.goto('http://localhost:8025');
  await page.waitForTimeout(1500);
  await say(page, 'Mailpit (local test mail server) caught the status-change email.', 2500);
  await page.getByText(JOB_TITLE).first().click().catch(() => undefined);
  await page.waitForTimeout(4000);
});
