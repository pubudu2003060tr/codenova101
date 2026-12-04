// Seeds demo data through the public API, so every record goes through validation and the real AI pipeline.
//
// Usage (backend running on :8080 with the model reachable; Node 20 or later, no packages needed):
//   node scripts/seed-demo.mjs
//
// Options (environment variables):
//   API_URL        default http://localhost:8080/api
//   DEMO_PASSWORD  password for the demo accounts; default "Demo@12345" (synthetic local accounts only)
//
// Accounts it creates (all synthetic):
//   recruiter  rita@demo.test     TechNova Solutions: 2 published jobs, 1 draft, 1 closed
//   recruiter  sanjay@demo.test   CloudWave Labs: 1 published job
//   applicant  nimal@demo.test    junior backend CV, gap analysis, 12-week roadmap, 2 applications
//   applicant  ayesha@demo.test   strong backend CV, analysis against a custom job, 2 applications
// Plus a recruiter direct upload (Kasun, with a prompt-injection line), application statuses and a comparison.
//
// Safe to run again: existing accounts log in, existing jobs are reused and duplicates are skipped.
// AI steps take a few minutes in total; the script waits for each one.

import { readFile } from 'node:fs/promises';

const API = process.env.API_URL ?? 'http://localhost:8080/api';
const PASSWORD = process.env.DEMO_PASSWORD ?? 'Demo@12345';
const SAMPLES = new URL('../samples/', import.meta.url);
const DEADLINE = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);
const DONE = ['COMPLETED', 'FAILED'];

const log = (...args) => console.log(...args);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sample = (file) => readFile(new URL(file, SAMPLES), 'utf8');

/** Sends a request; returns { status, body }. Failures are logged, not thrown, so one bad step does not stop the seed. */
async function call(method, path, token, body) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const response = await fetch(API + path, { method, headers, body: payload });
  const text = await response.text();
  const json = text ? JSON.parse(text) : null;
  if (response.status >= 400 && response.status !== 409) {
    log(`  ! ${method} ${path} -> ${response.status} ${json?.message ?? ''}`);
  }
  return { status: response.status, body: json };
}

/** Polls until `read()` returns a finished status (or ~6 minutes pass). */
async function waitFor(label, read, statusOf = (x) => x?.status) {
  let value;
  for (let i = 0; i < 120; i++) {
    value = await read();
    if (DONE.includes(statusOf(value))) {
      log(`  ${label}: ${statusOf(value)}${value.error ? ` (${value.error.code})` : ''}`);
      return value;
    }
    await sleep(3000);
  }
  log(`  ${label}: still ${statusOf(value)} after waiting`);
  return value;
}

async function account(name, email, role) {
  let r = await call('POST', '/auth/register', null, { name, email, password: PASSWORD, role });
  if (r.status === 409) {
    r = await call('POST', '/auth/login', null, { email, password: PASSWORD });
  }
  if (!r.body?.token) {
    throw new Error(`Could not register or log in ${email}. Is the backend running at ${API}?`);
  }
  log(`  ${email} (${role})`);
  return r.body.token;
}

async function uploadCv(token, file) {
  const form = new FormData();
  form.append('file', new Blob([await sample(file)], { type: 'text/plain' }), file);
  const r = await call('POST', '/cvs', token, form);
  const id = r.status === 409 ? r.body.details.cvId : r.body.id;
  return waitFor(`CV ${file}`, async () => (await call('GET', `/cvs/${id}`, token)).body);
}

const FRONTEND_JD = `We are looking for a Frontend Developer to build responsive web applications with Angular and TypeScript.
You will work with designers and backend engineers to deliver accessible, fast user interfaces that consume REST APIs.
Required: Angular, TypeScript, HTML and CSS, consuming REST APIs, Git.
Preferred: RxJS, unit testing with Jasmine or Jest, Angular Material, basic UX design knowledge.
At least 1 year of professional frontend experience. A degree in Computer Science or a related field.`;

const DATA_JD = `TechNova is hiring a Data Analyst to turn product and sales data into clear reports and dashboards.
Required: SQL, Excel, Python with pandas, data visualisation with Power BI or Tableau, communicating findings to non-technical teams.
Preferred: statistics, A/B testing, dbt. A degree in Statistics, Mathematics, Computer Science or similar.`;

const QA_JD = `We need a QA Engineer to design and run manual and automated tests for our web platform.
Required: test case design, Selenium or Cypress, API testing with Postman, bug tracking in Jira.
Preferred: Java or JavaScript for test automation, CI pipelines. At least 1 year of QA experience.`;

const DEVOPS_JD = `CloudWave Labs is looking for a DevOps Engineer to run and automate our cloud infrastructure.
Required: Linux, Docker, Kubernetes, CI/CD with GitHub Actions or Jenkins, AWS, scripting with Bash or Python.
Preferred: Terraform, Prometheus and Grafana monitoring, RabbitMQ or Kafka. At least 2 years of experience in operations or backend.`;

async function main() {
  log('== Accounts');
  const rita = await account('Rita Jayasinghe', 'rita@demo.test', 'RECRUITER');
  const sanjay = await account('Sanjay Perera', 'sanjay@demo.test', 'RECRUITER');
  const nimal = await account('Nimal Fernando', 'nimal@demo.test', 'APPLICANT');
  const ayesha = await account('Ayesha Silva', 'ayesha@demo.test', 'APPLICANT');
  await call('PUT', '/me', nimal, {
    name: 'Nimal Fernando', title: 'Junior Backend Developer', phone: '+94 77 123 4567',
    links: ['https://github.com/nimal-dev', 'https://linkedin.com/in/nimal-fernando'],
  });
  await call('PUT', '/me', ayesha, {
    name: 'Ayesha Silva', title: 'Software Engineer', phone: '+94 71 555 0101', links: ['https://github.com/ayesha-silva'],
  });

  log('== Companies');
  await call('PUT', '/recruiter/company', rita, {
    name: 'TechNova Solutions', description: 'Product engineering company building retail and logistics platforms.',
    industry: 'Software', website: 'https://technova.example.com', location: 'Colombo, Sri Lanka',
    contactEmail: 'careers@technova.example.com', logoUrl: null,
  });
  await call('PUT', '/recruiter/company', sanjay, {
    name: 'CloudWave Labs', description: 'Cloud infrastructure and DevOps consultancy.',
    industry: 'Cloud Services', website: 'https://cloudwave.example.com', location: 'Kandy, Sri Lanka',
    contactEmail: 'jobs@cloudwave.example.com', logoUrl: null,
  });

  log('== Jobs (the model extracts the requirements of each job)');
  const specs = [
    [rita, 'Backend Engineer (Java)', await sample('jd-backend-engineer.txt'), ['Java', 'Spring Boot', 'REST APIs', 'SQL'], ['Docker', 'RabbitMQ'], 'FULL_TIME', 'Colombo', 'Engineering', 'PUBLISHED'],
    [rita, 'Frontend Developer (Angular)', FRONTEND_JD, ['Angular', 'TypeScript'], ['RxJS'], 'FULL_TIME', 'Colombo (Hybrid)', 'Engineering', 'PUBLISHED'],
    [rita, 'Data Analyst', DATA_JD, ['SQL', 'Python'], ['Power BI'], 'CONTRACT', 'Remote', 'Data', 'DRAFT'],
    [rita, 'QA Engineer', QA_JD, ['Selenium', 'Postman'], [], 'FULL_TIME', 'Colombo', 'Quality Assurance', 'CLOSED'],
    [sanjay, 'DevOps Engineer', DEVOPS_JD, ['Docker', 'Kubernetes', 'AWS'], ['Terraform'], 'FULL_TIME', 'Kandy', 'Operations', 'PUBLISHED'],
  ];
  const created = [];
  for (const [token, title, description, requiredSkills, preferredSkills, employmentType, location, category, target] of specs) {
    const existing = ((await call('GET', '/recruiter/jobs', token)).body ?? []).find((j) => j.title === title);
    const job = existing ?? (await call('POST', '/recruiter/jobs', token, {
      title, description, responsibilities: null, requiredSkills, preferredSkills, employmentType, location, category,
      deadline: DEADLINE, experience: '1+ years', qualifications: 'Degree in a related field',
    })).body;
    created.push({ token, title, id: job.id, target });
  }
  const jobs = {};
  for (const { token, title, id, target } of created) {
    const job = await waitFor(`requirements of ${title}`, async () => (await call('GET', `/recruiter/jobs/${id}`, token)).body,
      (j) => j?.requirementsStatus);
    if ((target === 'PUBLISHED' || target === 'CLOSED') && job.status === 'DRAFT') {
      await call('POST', `/recruiter/jobs/${id}/publish`, token);
    }
    if (target === 'CLOSED' && job.status !== 'CLOSED') {
      await call('POST', `/recruiter/jobs/${id}/close`, token);
    }
    jobs[title] = id;
  }
  const backend = jobs['Backend Engineer (Java)'];

  log('== Applicant CVs');
  const nimalCv = await uploadCv(nimal, 'cv-nimal-backend.txt');
  const ayeshaCv = await uploadCv(ayesha, 'cv-ayesha-strong.txt');

  log('== Gap analyses and a roadmap');
  // The same CV and published job return the existing analysis; a custom job and a roadmap are reused by hand.
  const a1 = (await call('POST', '/analyses', nimal, { cvId: nimalCv.id, jobId: backend })).body;
  const customTitle = 'Senior Java Developer';
  const ayeshaAnalyses = (await call('GET', '/analyses?size=50', ayesha)).body?.items ?? [];
  const a2 = ayeshaAnalyses.find((a) => a.job.custom && a.job.title === customTitle)
    ?? (await call('POST', '/analyses', ayesha, {
      cvId: ayeshaCv.id,
      customJob: {
        title: customTitle,
        description: 'Senior Java developer to lead a small team building Spring Boot microservices on AWS with Kafka, Docker '
          + 'and Kubernetes. Mentoring juniors and code reviews are expected.',
      },
    })).body;
  const nimalAnalysis = await waitFor('analysis Nimal vs Backend Engineer', async () => (await call('GET', `/analyses/${a1.id}`, nimal)).body);
  await waitFor('analysis Ayesha vs custom job', async () => (await call('GET', `/analyses/${a2.id}`, ayesha)).body);
  if (nimalAnalysis?.status === 'COMPLETED') {
    const existing = (await call('GET', `/roadmaps?analysisId=${a1.id}`, nimal)).body?.items ?? [];
    const roadmap = existing[0] ?? (await call('POST', `/analyses/${a1.id}/roadmaps`, nimal, { weeks: 12, hoursPerWeek: 8 })).body;
    await waitFor('roadmap Nimal, 12 weeks', async () => (await call('GET', `/roadmaps/${roadmap.id}`, nimal)).body);
  }

  log('== Applications');
  const applications = {};
  for (const [key, token, cv, jobId] of [
    ['nimal-backend', nimal, nimalCv, backend],
    ['nimal-devops', nimal, nimalCv, jobs['DevOps Engineer']],
    ['ayesha-backend', ayesha, ayeshaCv, backend],
    ['ayesha-frontend', ayesha, ayeshaCv, jobs['Frontend Developer (Angular)']],
  ]) {
    const r = await call('POST', '/applications', token, { jobId, cvId: cv.id });
    log(`  ${key}: ${r.status === 201 ? 'applied' : r.body?.code ?? r.status}`);
    if (r.status === 201) {
      applications[key] = r.body.id;
    }
  }

  log('== Recruiter direct upload (Kasun: contains a prompt-injection line and an employment gap)');
  const form = new FormData();
  form.append('files', new Blob([await sample('cv-kasun-injection.txt')], { type: 'text/plain' }), 'cv-kasun-injection.txt');
  await call('POST', `/recruiter/jobs/${backend}/candidates`, rita, form);

  log('== Waiting for the evaluations of the backend job');
  let evaluations = [];
  for (let i = 0; i < 150; i++) {
    evaluations = (await call('GET', `/recruiter/jobs/${backend}/evaluations`, rita)).body ?? [];
    if (evaluations.length && evaluations.every((e) => DONE.includes(e.status))) {
      break;
    }
    await sleep(3000);
  }
  for (const e of evaluations) {
    log(`  ${e.candidateName ?? e.fileName}: ${e.source} ${e.status} coverage ${e.score?.coverage ?? '-'}`);
  }

  log('== Application statuses (emails go to Mailpit)');
  for (const [key, status] of [['nimal-backend', 'SHORTLISTED'], ['ayesha-backend', 'UNDER_REVIEW']]) {
    if (applications[key]) {
      const r = await call('PATCH', `/recruiter/applications/${applications[key]}/status`, rita, { status });
      log(`  ${key} -> ${status}: ${r.status}`);
    }
  }

  log('== Comparison');
  const completed = evaluations.filter((e) => e.status === 'COMPLETED').map((e) => e.id);
  const comparisons = (await call('GET', `/recruiter/jobs/${backend}/comparisons`, rita)).body ?? [];
  if (comparisons.length) {
    log('  already exists');
  } else if (completed.length >= 2) {
    const comparison = (await call('POST', `/recruiter/jobs/${backend}/comparisons`, rita, { evaluationIds: completed.slice(0, 3) })).body;
    await waitFor('comparison', async () => (await call('GET', `/recruiter/comparisons/${comparison.id}`, rita)).body);
  } else {
    log('  skipped: fewer than two completed evaluations');
  }
  log('Seed finished.');
}

main().catch((error) => {
  console.error(`Seed failed: ${error.message}`);
  process.exit(1);
});
