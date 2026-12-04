import { APIRequestContext, Page, expect } from '@playwright/test';

/** The backend, called directly for setup (logins, ids, fault mode). */
export const API = process.env.E2E_API_URL ?? 'http://localhost:8080/api';
/** Same default as scripts/seed-demo.mjs; synthetic local demo accounts only. */
export const PASSWORD = process.env.DEMO_PASSWORD ?? 'Demo@12345';

export const RITA = 'rita@demo.test';
export const NIMAL = 'nimal@demo.test';
export const AYESHA = 'ayesha@demo.test';

export interface Auth {
  token: string;
  user: { id: string; name: string; role: string };
}

export async function login(request: APIRequestContext, email: string): Promise<Auth> {
  const response = await request.post(`${API}/auth/login`, { data: { email, password: PASSWORD } });
  expect(response.ok(), `log in ${email}; run node scripts/seed-demo.mjs first`).toBeTruthy();
  return response.json();
}

/** Starts the page already logged in, the way the app stores a session (localStorage). */
export async function signIn(page: Page, request: APIRequestContext, email: string): Promise<Auth> {
  const auth = await login(request, email);
  await page.addInitScript((a) => {
    localStorage.setItem('codenova.token', a.token);
    localStorage.setItem('codenova.user', JSON.stringify(a.user));
  }, auth);
  return auth;
}

/** The id of a published job, found through the public API by its title. */
export async function publicJobId(request: APIRequestContext, title: string): Promise<string> {
  const page = await (await request.get(`${API}/public/jobs`, { params: { q: title, size: 50 } })).json();
  const job = page.items.find((j: { title: string }) => j.title === title);
  expect(job, `published job "${title}"`).toBeTruthy();
  return job.id;
}

/** The id of one of the recruiter's own jobs (any status). */
export async function ownJobId(request: APIRequestContext, auth: Auth, title: string): Promise<string> {
  const jobs = await (await request.get(`${API}/recruiter/jobs`, { headers: bearer(auth) })).json();
  const job = jobs.find((j: { title: string }) => j.title === title);
  expect(job, `recruiter job "${title}"`).toBeTruthy();
  return job.id;
}

export async function setFaultMode(request: APIRequestContext, auth: Auth, mode: string): Promise<void> {
  const response = await request.put(`${API}/dev/llm-fault-mode`, { headers: bearer(auth), data: { mode } });
  expect(response.ok(), 'fault mode needs the dev profile').toBeTruthy();
}

export function bearer(auth: Auth): Record<string, string> {
  return { Authorization: `Bearer ${auth.token}` };
}

/** The error toast (bottom of the page). */
export function errorToasts(page: Page) {
  return page.locator('.toast-error');
}
