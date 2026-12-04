# Frontend

Angular 20 application in `frontend/`. The backend contract is [api.md](api.md); phases are in [plan.md](plan.md).

## 1. Stack and setup

| Item | Choice |
|---|---|
| Framework | Angular 20, standalone components, SCSS |
| UI | Custom components and design tokens (`src/styles/`), built from the Figma designs; no component library |
| Graph | Cytoscape.js |
| HTTP | `HttpClient` with functional interceptors |
| Real time | `@stomp/rx-stomp` (STOMP over WebSocket) |
| State | Services with signals; no state library |
| Forms | Reactive forms |

```bash
cd frontend
npm install
npm start        # http://localhost:4200
npm run build
```

`proxy.conf.json` forwards `/api` and the WebSocket path `/ws` to `http://localhost:8080`, so the app uses relative URLs and needs no CORS setup in development. The frontend holds no secrets and needs no `.env` file.

## 2. Folder structure

```
src/app/
  core/        auth service, interceptors, guards, realtime service, watch-resource, API models
  shared/      status view, score badge, match chip, file upload, empty state
  layouts/     public-layout, applicant-layout, recruiter-layout
  auth/        role-specific login and register, auth shell
  jobs/        job list, job details, apply panel, company pieces (public and applicant)
  account/     profile page (both roles)
  public/      home and landing sections, jobs, companies, company, not found
  applicant/   overview, cvs, analysis, roadmaps, applications, profile
  recruiter/   overview, company, jobs, applications, evaluation, comparison, graph
```

All routes are in `app.routes.ts`.

## Current state

Phases 1 to 5 are built and styled after the Figma file "codenova101 - Recruitment Platform UI".

- **Styles:** design tokens in `src/styles/_tokens.scss`, element defaults in `_base.scss`, the shell (sidebar, top bar, auth card, status view, toasts) in `_shell.scss`. Feature components keep their own styles in the component (`styles`), using the tokens. Icons are Material Symbols Outlined: `<span class="icon">name</span>`.
- **Components:** standalone, `OnPush`, signal inputs and outputs, inline templates. Pages compose small presentational components; data access stays in the page.
- **Core:** API services in `core/api/` (applicant: `CvService`, `AnalysisService`, `RoadmapService`; recruiter: `CompanyService`, `RecruiterJobService`, `EvaluationService`, `ComparisonService`, `GraphService`). `liveResource()` follows one background resource on a detail page and `liveList()` follows the running items of a list (paged or plain array; `lazy` waits for route inputs; `statusOf` reads a job's `requirementsStatus`); both build on `watchResource`. `openFileInNewTab()` opens a CV that needs the bearer token.
- **Applicant (phase 2):** `applicant/` holds overview, My CVs, new analysis, analysis result, analyses history, roadmap and roadmaps history. Its routes are in `applicant/applicant.routes.ts` and are lazy-loaded.
- **Recruiter (phase 3):** `recruiter/` holds the dashboard, company profile, jobs (list, new/edit, details with requirements and publish/close), candidates (upload 1-10 CVs, follow each evaluation, select 2-5 to compare), the evaluation page, the comparison matrix and the knowledge graph. Routes are in `recruiter/recruiter.routes.ts` and are lazy-loaded. `/recruiter/jobs/:id/candidates/:evaluationId` shows one evaluation; the comparison page takes `?c=<comparisonId>` and the graph `?ids=<evaluationIds>`.
- **Knowledge graph:** Cytoscape is loaded on first use (`import('cytoscape')`), so it is a separate chunk. Layout is `cose`; colours are read from the design tokens. Filtering by skill or domain fades nodes outside the chosen node's neighbourhood.
- **Shared:** `chip` (`app-chip`, `app-match-chip`, `app-task-status-chip`), `coverage-badge`, `progress-bar`, `file-upload`, `flag-list`, `empty-state`, `confirm-dialog`, `list-row`, `status-view`, `stat-card`, `tag-input` (a `string[]` form control), and the match views used by both roles: `requirement-card`, `match-column`, `score-cards`, `insight-list`, `cv-profile`.
- **Auth:** separate pages per role in `auth/`: `/applicant/login`, `/applicant/register`, `/recruiter/login`, `/recruiter/register` (one `Login` and one `Register` component; the role comes from route data, the text from `auth-copy.ts`, the split layout from `auth-shell.ts`). `/login` and `/register?role=RECRUITER` redirect to the matching page. Guards send `/recruiter/...` to the recruiter login and everything else to the applicant login, with `returnUrl`; logout returns to the role's login page.
- **Public site (phase 4):** `public/home.ts` is the landing page (hero with search, highlights, recent jobs or a "new roles are on their way" card when none are open, how it works, a recruiter section, companies, principles, call to action); its sections are in `public/landing/`. `/jobs`, `/jobs/:id`, `/companies` and `/companies/:id` use the shared `jobs/` components (`job-browser` with filters in the URL, `job-card`, `job-details`, `apply-panel`, `apply-dialog`, `company-logo`, `company-tile`, `job-picker`). The public layout has a footer and folds its nav into a menu on small screens. Unknown addresses show `public/not-found.ts`.
- **Applications (phase 4):** applicants apply from a job page (pick a ready CV), see `/applicant/applications` with status chips, and find jobs at `/applicant/jobs`. Recruiters see `/recruiter/jobs/:id/applications` (Applications tab) with coverage, a status menu and a link to the evaluation. Both reload on `APPLICATION` events. `/applicant/profile` and `/recruiter/settings` share `account/profile-page.ts` (`PUT /me`).
- **New analysis:** the "Published job" option (the default) lists open jobs with search (`app-job-picker`); `?jobId=` preselects one.
- **Phase 5:** candidate search (`recruiter/candidates/candidate-search.ts`) sits above the candidate list once an evaluation is complete; the evaluation page lists "Suggested interview questions".
- **Recruiter sidebar:** the per-job items open `/recruiter/jobs?pick=<applications|candidates|comparison|graph>`; the jobs page reads `pick` to act as the job picker.
- `/applicant/dev-tools` and `/recruiter/dev-tools` open the AI connection test with the failure simulator (dev profile only).
- The Phase 2 backend (CVs, analyses, roadmaps), the Phase 3 backend (company, jobs, candidates, comparison, graph), the Phase 4 backend (public jobs and companies, applications, profile) and the Phase 5 backend (candidate search, interview questions, emails) are ready; see `docs/api.md`. Use the synthetic files in `samples/` to test the pages. The model takes about 10-60 seconds per step, so pages show the `PENDING` and `PROCESSING` states.

## 3. Routes

| Path | Page | Access |
|---|---|---|
| `/` | Home | Public |
| `/jobs`, `/jobs/:id` | Job list, job details | Public |
| `/companies`, `/companies/:id` | Company list, company profile | Public |
| `/applicant/login`, `/applicant/register` | Applicant log in and sign up | Public |
| `/recruiter/login`, `/recruiter/register` | Recruiter log in and sign up | Public |
| `/login`, `/register` | Redirect to the applicant pages (`?role=RECRUITER` to the recruiter pages) | Public |
| `/applicant` | Overview | Applicant |
| `/applicant/jobs` | Find Jobs (reuses the job list) | Applicant |
| `/applicant/cvs` | My CVs | Applicant |
| `/applicant/analyses`, `/applicant/analyses/new`, `/applicant/analyses/:id` | Career Gap Analysis | Applicant |
| `/applicant/roadmaps`, `/applicant/roadmaps/:id` | Learning Roadmaps | Applicant |
| `/applicant/applications` | My Applications | Applicant |
| `/applicant/profile` | Profile | Applicant |
| `/recruiter` | Overview | Recruiter |
| `/recruiter/company` | Company Profile | Recruiter |
| `/recruiter/settings` | Profile | Recruiter |
| `/recruiter/jobs`, `/recruiter/jobs/new`, `/recruiter/jobs/:id`, `/recruiter/jobs/:id/edit` | Job Vacancies | Recruiter |
| `/recruiter/jobs/:id/applications` | Applications | Recruiter |
| `/recruiter/jobs/:id/candidates`, `/recruiter/jobs/:id/candidates/:evaluationId` | Candidate Evaluation | Recruiter |
| `/recruiter/jobs/:id/comparison` | Candidate Comparison | Recruiter |
| `/recruiter/jobs/:id/graph` | Skill Knowledge Graph | Recruiter |

Recruiter pages for applications, evaluation, comparison and graph work on one selected job. The sidebar links open a job picker first.

## 4. Core pieces

| Piece | Behaviour |
|---|---|
| `AuthService` | Login, register, logout; keeps the token and user in `localStorage` and in a signal |
| `authInterceptor` | Adds `Authorization: Bearer <token>` to `/api` requests |
| `errorInterceptor` | On `401`, logs out and opens the role's login page. Other errors show `message` from the error body in a snackbar. Field errors from `VALIDATION_ERROR.details` go to the form |
| `authGuard`, `roleGuard` | Block unauthenticated users and the wrong role; redirect to the user's own dashboard |
| `RealtimeService` | Connects to `/ws` after login with the token, subscribes to `/user/queue/updates`, exposes `events$`, reconnects automatically and disconnects on logout |
| `watchResource(type, id, fetch)` | Fetches the resource, fetches again on each matching event, and completes on `COMPLETED` or `FAILED`. While the socket is down it refreshes every 10 s |
| API services | One per resource (`CvService`, `AnalysisService`, `JobService`, ...) returning the typed models from `core/models` |

After login, `APPLICANT` goes to `/applicant` and `RECRUITER` to `/recruiter`.

## 5. Shared components

| Component | Purpose |
|---|---|
| `status-view` | One place for async states: `PENDING` and `PROCESSING` show progress text, `FAILED` shows the error message and a Retry button, `COMPLETED` shows the content |
| `match-chip` | Colour and label for a match status |
| `score-badge` | Coverage percentage with a "how this is calculated" tooltip |
| `file-upload` | Drag and drop or pick; checks PDF or TXT and 5 MB before uploading |
| `flag-badge` | Security warning and timeline "points to verify" |
| `empty-state` | Icon, message and one action |

**Colours**

Match chips follow the Figma `Chip/*` components:

| State | Chip |
|---|---|
| `MATCHED`, graph `COVERED` | Solid accent (blue) |
| `PARTIALLY_MATCHED` | Soft accent |
| `NOT_DEMONSTRATED`, graph `MISSING` | Muted grey |
| `UNVERIFIABLE`, graph `EXTRA` | Outline |

Always show the label with the colour.

## 6. Key screens

**Gap analysis result.** Header with job, CV and score badge. Three sections: What You Have (`MATCHED`), Partially Matched, What You Haven't Demonstrated (`NOT_DEMONSTRATED` and `UNVERIFIABLE`). Each row shows the requirement, a Required or Preferred tag, the evidence quote and the explanation. Below: strengths, areas to improve, recommendations, "How to present your CV" (`cvSuggestions`), and a "Generate roadmap" form (4 weeks, 3 months, 6 months, custom; optional hours per week).

**Roadmap.** Objectives, then a vertical timeline of milestones ("Weeks 1-3") with topics, exercises, outcomes and checkpoint. A separate "Portfolio projects" section with deliverables and the resume bullet. The disclaimer is always visible.

**Candidate evaluation.** Multi-file upload. Files in `rejected` are listed with their reason. One card per candidate with its own `status-view`, so a failed CV shows Retry while the others continue. A completed card shows the name, coverage, match counts, flags and a link to details. Checkboxes select candidates for comparison.

**Candidate details.** Profile, score, matches, strengths, points to verify (`pointsToVerify` plus `timelineFlags`) and a "Suggested interview questions" list (`interviewQuestions`).

**Candidate search.** A search box on the candidate evaluation page ("who has cloud experience and led a team?"). Show each result's name, coverage and its `matchedOn` reasons; clicking a result opens the candidate details. Show "No candidates match" for an empty list, and a small "keyword search used" note when `keywordFallback` is `true`. Disable the button while the request runs (it can take 10-30 s).

**Comparison.** Table with requirements as rows and candidates as columns; each cell is a `match-chip` with the evidence in a tooltip. Coverage and rank in the column header. The matrix shows at once; the AI explanation uses `status-view`. The advisory notice is always visible.

**Knowledge graph.** Cytoscape canvas with a side panel. Node shape and colour by type; skill nodes coloured by coverage. Filters for candidate, domain and skill. Clicking a node or edge shows its details and evidence. A legend explains the colours.

## 7. UX rules

- Every page has loading, empty and error states.
- Disable a submit button while its request is running, to stop double submits.
- Ask for confirmation before deleting a CV.
- Never show raw error objects or stack traces.
- A failed AI task never blocks the rest of the page.
- Analysing and applying are separate buttons with separate confirmation.

## 8. Build order

| Phase | Work |
|---|---|
| 1 | Core (auth, interceptors, guards, realtime service), three layouts, login and register, `status-view`, models |
| 2 | My CVs, new analysis, analysis result, roadmap |
| 3 | Company, jobs, candidate evaluation, comparison, graph |
| 4 | Home, job list and details, company page, applications for both roles |
| 5 | Approved extras |
| 6 | Polish, empty states, demo run |
