# Talenta

Talenta is an AI-powered recruitment and career gap analysis platform (repository: `codenova101`).

- **Applicants** upload a CV, compare it with a published job or any pasted job description, see which requirements their CV shows (with quotes from the CV), get a week-by-week upskilling roadmap and apply for jobs.
- **Recruiters** manage a company and its jobs, evaluate many CVs against a job at once, compare candidates side by side with a recommendation and reasoning, explore a skill knowledge graph, search candidates in plain language and manage applications.
- **Visitors** browse open jobs and companies on the public site.

All AI features use `gemma4:26b`. The model reads and classifies text; code calculates every score, ranking and graph, so the same validated data always gives the same result.

## Contents

- [Features](#features)
- [Run locally](#run-locally)
- [Demo data](#demo-data)
- [Architecture](#architecture)
- [AI flow](#ai-flow)
- [Validation, retries and failure handling](#validation-retries-and-failure-handling)
- [Scoring](#scoring)
- [Knowledge graph](#knowledge-graph)
- [Security and privacy](#security-and-privacy)
- [Limitations](#limitations)
- [Contributions](#contributions)

Detailed documents: [requirements](docs/requirements.md), [features](docs/features.md), [plan](docs/plan.md), [API contract](docs/api.md), [frontend](docs/frontend.md), [architecture](docs/architecture.md).

## Features

| Area | What it does |
|---|---|
| Accounts | Register and log in as an applicant or a recruiter (JWT). Profile with title, phone and links |
| Public site | Landing page, job search with filters, job details, company pages |
| CVs | PDF or TXT up to 5 MB. Text extraction, candidate profile, prompt-injection flags, timeline checks (employment gaps, overlapping roles, invalid dates) |
| Gap analysis | Each requirement is matched, partly matched, not demonstrated or unverifiable, with a quote from the CV. Coverage score, strengths, improvements and CV suggestions |
| Roadmap | 1 to 52 weeks with optional hours per week: milestones, exercises, checkpoints, portfolio projects and a CV bullet for each project |
| Applications | Apply with a ready CV, one application per job; live status updates and email notifications |
| Recruiter jobs | Draft, publish, close; requirements are extracted by the model and shown to the recruiter |
| Multi-CV evaluation | Upload up to 10 CVs at once or evaluate applicants; each CV is its own background task |
| Comparison | 2 to 5 candidates in a requirement matrix, ranked by code, with an AI explanation of the recommendation, trade-offs and points to verify |
| Knowledge graph | Job, skills, qualifications, domains and candidates, with covered, missing and extra skills |
| Extras | Natural-language candidate search, interview questions, CV improvement suggestions, email |
| Reliability | Background queue, live status over WebSocket, retries, schema validation, a clear failure message and a retry button |

## Run locally

### Prerequisites

- JDK 21
- Node.js 20 or later
- Docker Desktop
- Access to an Ollama-compatible endpoint that serves `gemma4:26b`

### 1. Configuration

From the repository root, create your local configuration and fill in the values (model endpoint, a JWT secret of at least 32 characters, RabbitMQ user and password):

```bash
cp .env.example .env
```

`.env` is git-ignored. Docker Compose and the backend both read it.

| Environment | Profile | Source of values |
|---|---|---|
| Local | `dev` (default) | `.env` in the repository root |
| Production | `prod` | Variables provided by the platform; no defaults, no dev tools |

### 2. Infrastructure

```bash
docker compose up -d --wait
```

This starts MongoDB 7 (single-node replica set), RabbitMQ (management UI on <http://localhost:15672>) and Mailpit, which catches all emails (<http://localhost:8025>).

### 3. Backend

```bash
cd backend
./mvnw spring-boot:run
```

On Windows PowerShell use `.\mvnw.cmd spring-boot:run`. The API runs on <http://localhost:8080>; check <http://localhost:8080/actuator/health>.

Run the tests (MongoDB must be running): `./mvnw clean verify`.

### 4. Frontend

```bash
cd frontend
npm install
npm start
```

Open <http://localhost:4200>. The dev server forwards `/api` and `/ws` to the backend.

## Demo data

With the backend and the model running:

```bash
node scripts/seed-demo.mjs
```

The script uses only the public API, so every record goes through validation and the real AI pipeline. It takes a few minutes and can be run again safely. All people and companies are synthetic (see [samples](samples/README.md)).

| Account | Role | What it has |
|---|---|---|
| `rita@demo.test` | Recruiter | TechNova Solutions: Backend Engineer and Frontend Developer (published), Data Analyst (draft), QA Engineer (closed). Three evaluated candidates, a comparison and changed application statuses |
| `sanjay@demo.test` | Recruiter | CloudWave Labs: DevOps Engineer (published) |
| `nimal@demo.test` | Applicant | Junior backend CV, gap analysis against Backend Engineer, 12-week roadmap, two applications |
| `ayesha@demo.test` | Applicant | Strong backend CV, analysis against a pasted job description, two applications |

The demo password is set at the top of [scripts/seed-demo.mjs](scripts/seed-demo.mjs) and can be changed with the `DEMO_PASSWORD` variable. Kasun's CV, uploaded by Rita, contains a prompt-injection line and an employment gap to show the security and timeline flags.

### Demonstrate AI failure handling

In the `dev` profile, the **AI connection test** page (`/applicant/dev-tools` or `/recruiter/dev-tools`) switches the simulated failure: `MALFORMED_JSON`, `TIMEOUT`, `UNAVAILABLE` or `FLAKY` (fails, then works). The same switch is `PUT /api/dev/llm-fault-mode`.

1. Choose `UNAVAILABLE`, then generate a roadmap or upload a CV.
2. The task is tried three times, then shows "AI analysis is temporarily unavailable. Please retry." The application stays up, and earlier results are unchanged.
3. Choose `NONE` and press **Retry**: the task completes.

`FLAKY` shows a success after a retry. `MALFORMED_JSON` shows repair requests and then a controlled failure. The simulator is not available in the `prod` profile.

### End-to-end tests

Browser tests with Playwright are in [e2e](e2e). They need the backend, the frontend dev server and the demo data, and they use the installed Google Chrome (set `E2E_CHANNEL` to use another browser).

```bash
cd e2e
npm install
npm test            # all tests; the @ai test uses the real model
npm run test:fast   # skip the @ai test
npm run report      # open the HTML report
npm run test:headed # the same tests in a visible browser (E2E_SLOWMO=400 slows them down)
npm run tour        # a visible demo of every scenario at human speed (uses the real model, about 15 minutes)
```

They cover the public site, login and sign-up return links, the applicant and recruiter workspaces, the knowledge graph and AI failure handling (workflow 5). Failure cases such as a closed job or a server error are simulated in the browser, so they do not change data. Each run creates one new test applicant and one 4-week roadmap for Nimal.

The tour (`e2e/tour`) signs up `tour.recruiter@demo.test` and `tour.applicant@demo.test` on its first run (later runs log in), then creates a company, a job, a CV, an analysis, a roadmap, an application, two uploaded CVs and a comparison. Each part is recorded as a video in `e2e/test-results-tour`.

## Architecture

A modular monolith: one Spring Boot application serves the API and also consumes its own background tasks.

```mermaid
flowchart LR
    U[Browser] --> FE[Angular app]
    FE -->|REST and JWT| API[Spring Boot API]
    API -.->|WebSocket status events| FE
    API --> DB[(MongoDB)]
    API -->|publish task| MQ[[RabbitMQ]]
    MQ -->|consume, 2 at a time| W[AI task workers]
    W --> DB
    W --> AI[LlmClient]
    AI -->|HTTPS| G[gemma4:26b endpoint]
    W -.->|optional| M[Mail server]
```

| Part | Technology |
|---|---|
| Frontend | Angular 20 (standalone components, signals), custom components on shared design tokens, Cytoscape.js |
| Backend | Spring Boot 4.1, Java 21, Spring Security (JWT), Spring Data MongoDB, Spring AMQP, STOMP over WebSocket, Apache PDFBox |
| Data | MongoDB 7 |
| Queue | RabbitMQ |
| AI | `gemma4:26b` through an Ollama-compatible `/api/chat` endpoint |

Each backend module (`auth`, `company`, `job`, `cv`, `analysis`, `application`, `evaluation`, `comparison`, `graph`, `matching`, `ai`, `task`, `realtime`, `security`) follows Controller → Service → Repository. The API contract is [docs/api.md](docs/api.md).

### Background tasks

Every AI operation runs in the background, so the API answers at once and a slow model never blocks a request.

```mermaid
sequenceDiagram
    participant FE as Angular
    participant API as API
    participant MQ as RabbitMQ
    participant W as Worker
    participant AI as gemma4:26b
    FE->>API: POST /analyses
    API->>API: Save analysis as PENDING
    API->>MQ: Publish task (type, id)
    API-->>FE: 202 Accepted
    MQ->>W: Deliver task
    W->>W: Set PROCESSING
    W->>AI: Calls with retry and validation
    W->>W: Save result as COMPLETED or FAILED
    W-->>FE: WebSocket event (type, id, status)
    FE->>API: GET /analyses/{id}
```

- Messages carry only a task type and an id; document text stays in MongoDB.
- Status events hold no document data. The browser fetches the result through the secured REST endpoint.
- If the WebSocket drops, nothing is lost: status is stored, and the browser reloads on reconnect.
- On startup, tasks left in `PROCESSING` are set to `FAILED` so they can be retried.

## AI flow

```mermaid
flowchart TD
    A[CV file] --> B[Validate type, signature and size]
    B --> C[Extract text, at most 20,000 characters]
    C --> D[Injection shield: remove and flag]
    D --> E[LLM: candidate profile]
    J[Job text] --> K[LLM: requirements]
    E --> M[LLM: match each requirement with a quote]
    K --> M
    M --> EV[Code: verify each quote in the CV text]
    EV --> S[Code: coverage score]
    S --> I[LLM: insights, interview questions, CV suggestions]
    S --> R[LLM: roadmap]
    S --> C2[LLM: comparison explanation]
    S --> G[Code: knowledge graph]
    E --> T[Code: timeline checks]
```

| Step | Model input | Done once per |
|---|---|---|
| Candidate profile | Cleaned CV text | CV |
| Job requirements | Job fields | Job version |
| Requirement matching | Profile, CV text, requirements | CV and job version |
| Insights | Matches and profile summary | Analysis or evaluation |
| Roadmap | Gaps, existing skills, timeframe | Request |
| Comparison explanation | Matrix and scores, no full CVs | Comparison |
| Skill relations | Skill names of the job | Job version |
| Search filters | Recruiter question | Search |

Results remember the job version they were built with. When a recruiter edits a job, older results are marked outdated and can be rerun.

## Validation, retries and failure handling

All model calls go through one `LlmClient`.

```mermaid
flowchart TD
    A[Prompt and JSON schema] --> B[Call model with timeout]
    B -->|timeout or HTTP error| R{Attempts left?}
    B -->|response| C[Parse JSON]
    C -->|invalid| P[Next attempt is a repair request with the errors]
    C -->|valid| D[Validate fields, enums, ids]
    D -->|invalid| P
    P --> R
    D -->|valid| OK[Typed result]
    R -->|yes, wait 2 s then 4 s| B
    R -->|no| F[FAILED with a code and message]
```

- **Structured output:** every request sends a JSON schema in `format`, with `temperature: 0` and `think: false`.
- **Validation:** required fields, allowed enum values, every requirement id returned exactly once, no unknown ids, length limits.
- **Repair:** after an invalid answer, the next attempt tells the model what was wrong.
- **Evidence check:** a quote that cannot be found in the CV text makes the match `UNVERIFIABLE`.
- **Retries:** 3 attempts, each with a 120 s timeout.
- **No invented results:** after the last attempt the task is `FAILED` with `AI_UNAVAILABLE`, `AI_TIMEOUT` or `AI_INVALID_RESPONSE`. No other model is called, earlier results are kept and the user can retry.
- **Isolation:** each CV is its own task, so one failure does not affect the others. At most 2 model calls run in parallel.
- **Logging:** operation, attempt, duration and error type only; never document text.

## Scoring

```
weight:  REQUIRED = 2, PREFERRED = 1
value:   MATCHED = 1, PARTIALLY_MATCHED = 0.5, NOT_DEMONSTRATED = 0, UNVERIFIABLE = 0
coverage = round( sum(weight × value) / sum(weight) × 100 )
```

Candidates are ranked by coverage, then by required items matched, then by required items partly matched. Equal results share a rank, and a tie is shown as a tie. The score describes evidence found in the CV, not a person's ability.

## Knowledge graph

Built by code from validated data on each request; no graph database.

- A job node; skill and qualification nodes from its requirements (`REQUIRES_SKILL`, `PREFERS_SKILL`, `REQUIRES_QUALIFICATION`).
- Candidate nodes from evaluations, with `HAS_DEMONSTRATED_SKILL` and `HAS_QUALIFICATION` edges for matched and partly matched requirements, plus their other skills.
- Domain nodes with `BELONGS_TO_DOMAIN` edges.
- `RELATED_TO` edges between related job skills (for example Java and Spring Boot), each with a short reason. They come from one model call per job version, made in the background after the requirements are extracted, and only link skills of that job. This call is optional: if it fails, the graph is drawn without these edges.
- Skill names are normalised so one skill is one node. Each skill is `COVERED`, `MISSING` or `EXTRA`.

## Security and privacy

| Area | Approach |
|---|---|
| Passwords and sessions | BCrypt; stateless JWT with `APPLICANT` and `RECRUITER` roles |
| Ownership | Every query filters by owner or company; another user's resource returns 404 |
| Uploads | Extension, content type, file signature and size checks; text extraction only |
| Prompt injection | The shield removes instruction-like lines and flags the CV; document text is wrapped in delimiters and treated as data; outputs must pass validation; scores come from code |
| Bias | Prompts exclude age, gender, ethnicity, religion, marital status and photos |
| Privacy | CV text goes only to the configured model endpoint; analysing a CV never shares it with a company, only applying does |
| Secrets | Environment variables only; `.env.example` holds placeholders |

## Limitations

- Only PDF and TXT files with a text layer: no OCR for scanned PDFs and no DOCX.
- Only the first 20,000 characters of a CV are used; the page says so when a CV was longer.
- One model with no fallback. When it is unavailable, AI features fail with a clear message and must be retried.
- The model can misread a CV or a job. Evidence quotes are checked against the CV text, but a correct quote can still be classified too generously or too strictly. Results are advisory; decisions stay with people.
- Matching works best on English documents.
- Related-skill edges link only skills the job asks for, not a candidate's other skills, and they are suggestions from the model.
- One recruiter owns one company; there are no team accounts.
- No password reset or email verification.
- Email is optional: when the mail server is down, the failure is logged and nothing else is affected.
- Candidate search falls back to keyword matching when the model cannot read the question.
- The fault simulator exists only in the `dev` profile.

## Contributions

| Member | Main areas |
|---|---|
| Pubudu Madhushan ([@pubudu2003060tr](https://github.com/pubudu2003060tr)) | Backend, AI pipeline, API contract, documentation |
| Abishek Haththakage | Angular frontend: public site, applicant and recruiter workspaces |

`git shortlog -sn` shows the commits of both members.
