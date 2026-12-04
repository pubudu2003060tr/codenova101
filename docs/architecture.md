# Architecture

## 1. System overview

A modular monolith. One Spring Boot application serves the API and also consumes its own background tasks.

```mermaid
flowchart LR
    U[Browser] --> FE[Angular app]
    FE -->|REST and JWT| API[Spring Boot API]
    API -.->|WebSocket status events| FE
    API --> DB[(MongoDB)]
    API -->|publish task| MQ[[RabbitMQ]]
    MQ -->|consume, 2 at a time| W[AI task workers]
    W --> DB
    W --> AI[AI layer: LlmClient]
    AI -->|HTTPS| G[gemma4:26b endpoint]
    W -.->|optional| M[Mail server]
```

| Part | Technology |
|---|---|
| Frontend | Angular, custom components on shared design tokens, Cytoscape.js |
| Backend | Spring Boot 4.1, Java 21, Spring Security (JWT), Spring Data MongoDB, Spring AMQP, Spring WebSocket (STOMP) |
| Database | MongoDB 7 |
| Queue | RabbitMQ |
| Documents | Apache PDFBox |
| AI | `gemma4:26b` through an Ollama-compatible endpoint |

## 2. Backend modules

Package `com.codenova.backend`. Each module follows Controller -> Service -> Repository.

| Module | Responsibility |
|---|---|
| `auth` | Registration, login, JWT, current user |
| `company` | Company profile |
| `job` | Jobs, publishing, requirement extraction |
| `cv` | Upload, validation, text extraction, candidate profile |
| `analysis` | Applicant gap analysis and roadmap |
| `application` | Job applications and status |
| `evaluation` | Recruiter evaluations, comparison, search |
| `graph` | Knowledge graph construction |
| `matching` | Shared matching, evidence verification and scoring |
| `ai` | `LlmClient`, prompts, schemas, validation, fault simulator |
| `task` | Queue publisher, consumers, status handling |
| `realtime` | WebSocket endpoint, token check, status events |
| `security` | Injection shield, ownership checks |
| `common` | Errors, pagination, configuration |

`matching` and `ai` are shared, so applicants and recruiters use one pipeline.

## 3. AI pipeline

```mermaid
flowchart TD
    A[CV file] --> B[Validate type and size]
    B --> C[Extract text]
    C --> D[Injection shield: remove and flag]
    D --> E[LLM: candidate profile]
    J[Job text] --> K[LLM: requirements]
    E --> V1[Validate and save]
    K --> V2[Validate and save]
    V1 --> M[LLM: match each requirement with evidence]
    V2 --> M
    M --> EV[Code: verify evidence in CV text]
    EV --> S[Code: coverage score]
    S --> I[LLM: insights]
    S --> R[LLM: roadmap]
    S --> C2[LLM: comparison explanation]
    S --> G[Code: graph nodes and edges]
    V1 --> T[Code: timeline checks]
```

**Rule:** the model reads and classifies text. Code calculates scores, ranks candidates, checks dates and builds the graph.

| Operation | Input | Reuse |
|---|---|---|
| Candidate profile | Cleaned CV text | Once per CV |
| Job requirements | Job fields | Once per job version |
| Requirement matching | Structured profile, CV text, requirements | Once per CV and job version |
| Insights | Matches and profile summary | With the analysis |
| Roadmap | Gaps, existing skills, timeframe | Per request |
| Comparison explanation | Matrix and scores, no full CVs | Per comparison |
| Skill relations | Skill names | Once per job |
| Search filters (optional) | Recruiter question | Per query |

## 4. Reliability

Every model call goes through `LlmClient`.

```mermaid
flowchart TD
    A[Build prompt and JSON schema] --> B[Call model with timeout]
    B -->|timeout or HTTP error| R{Attempts left?}
    B -->|response| C[Parse JSON]
    C -->|invalid| P[Repair request with the validation errors]
    C -->|valid JSON| D[Validate fields, enums, identifiers]
    D -->|invalid| P
    P --> R
    D -->|valid| OK[Return typed result]
    R -->|yes, wait with backoff| B
    R -->|no| F[Controlled failure]
    F --> X[Task FAILED with code and message; earlier results kept; user can retry]
```

| Setting | Default |
|---|---|
| Timeout per call | 120 s |
| Attempts | 3 |
| Delay between attempts | 2 s, then 4 s |
| Parallel model calls | 2 |

- **Validation:** required fields, allowed enum values, every requirement id returned exactly once, no unknown ids, length limits.
- **No invented results:** when all attempts fail, the resource is `FAILED`. No other model is called.
- **Batches:** each CV is its own task, so one failure does not affect the others.
- **Restart recovery:** on startup, resources left in `PROCESSING` are set to `FAILED` so they can be retried.
- **Logging:** operation, attempt, duration and error type. Never document text.
- **Fault simulator:** `LLM_FAULT_MODE` (`NONE`, `MALFORMED_JSON`, `TIMEOUT`, `UNAVAILABLE`, `FLAKY`) for the failure demonstration. Development only.

## 5. Asynchronous processing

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

- Messages carry only a task type and a resource id. Document content stays in MongoDB.
- A worker first makes sure the things it depends on exist (CV profile, job requirements) and creates them if needed, so tasks can run in any order.
- Workers are idempotent: a task for a resource that is already `COMPLETED` is skipped.
- After every status change the worker sends a small event to the owner over WebSocket (`/user/queue/updates`). The event holds no document data; the client fetches the resource through the secured REST endpoint.
- The STOMP connection is authenticated with the same JWT. Users subscribe only to their own queue.
- If the socket is down, nothing is lost: status is stored in MongoDB and the client refreshes on reconnect.
- Retries happen inside `LlmClient`. A task that still fails is not re-queued; the user retries it.

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> PROCESSING
    PROCESSING --> COMPLETED
    PROCESSING --> FAILED
    FAILED --> PENDING: retry
```

## 6. Data model

```mermaid
erDiagram
    USER ||--o| COMPANY : owns
    COMPANY ||--o{ JOB : publishes
    USER ||--o{ CV : uploads
    USER ||--o{ ANALYSIS : owns
    CV ||--o{ ANALYSIS : analysed_in
    JOB ||--o{ ANALYSIS : target_of
    ANALYSIS ||--o{ ROADMAP : has
    USER ||--o{ APPLICATION : submits
    JOB ||--o{ APPLICATION : receives
    JOB ||--o{ EVALUATION : has
    CV ||--o| EVALUATION : evaluated_in
    APPLICATION ||--o| EVALUATION : creates
    JOB ||--o{ COMPARISON : has
```

| Collection | Main fields | Indexes |
|---|---|---|
| `users` | name, email, passwordHash, role, title, phone, links | unique `email` |
| `companies` | ownerId, name, logoUrl, description, industry, website, location, contactEmail | unique `ownerId` |
| `jobs` | companyId, ownerId, source (`COMPANY` or `CUSTOM`), job fields, status, requirements[], requirementsStatus, requirementsVersion, skillRelations[], skillRelationsVersion | `companyId`, `status` |
| `cvs` | ownerId, ownerRole, jobId (direct uploads), fileName, contentType, contentHash, file, text, profile, securityFlags[], timelineFlags[], status, error | `ownerId`; unique `ownerId + jobId + contentHash` |
| `analyses` | applicantId, cvId, jobId, requirementsVersion, matches[], score, insights, status, error | `applicantId`; unique `cvId + jobId` |
| `roadmaps` | applicantId, analysisId, weeks, hoursPerWeek, content, status, error | `analysisId` |
| `applications` | jobId, companyId, applicantId, cvId, status | unique `jobId + applicantId` |
| `evaluations` | jobId, companyId, cvId, source, applicationId, requirementsVersion, matches[], score, insights, status, error | `jobId`; unique `jobId + cvId` |
| `comparisons` | jobId, companyId, evaluationIds[], matrix, ranking, explanation, status, error | `jobId` |

- A custom job description is a `jobs` document with `source: CUSTOM`. It is private to its owner and never listed publicly.
- Unique indexes stop duplicate applications and duplicate CV uploads, including on double clicks.
- Results store the `requirementsVersion` they were built with. When a job's text changes, the version increases and older results are shown as outdated.
- Applying copies nothing: the recruiter's evaluation points to the submitted CV, and access is granted through the application.

## 7. Requirement coverage score

```
weight:  REQUIRED = 2, PREFERRED = 1
value:   MATCHED = 1, PARTIALLY_MATCHED = 0.5, NOT_DEMONSTRATED = 0, UNVERIFIABLE = 0
coverage = round( sum(weight x value) / sum(weight) x 100 )
```

The same validated matches always give the same score. Candidates are ranked by coverage, then by required items matched. The score describes evidence found in the CV, not a person's ability.

## 8. Knowledge graph construction

Built by code from validated data on each request. No graph database.

1. Job node from the job.
2. Skill and qualification nodes from the job's requirements, with `REQUIRES_*` or `PREFERS_SKILL` edges.
3. Candidate nodes from evaluations, with `HAS_DEMONSTRATED_SKILL` and `HAS_QUALIFICATION` edges for matched requirements and other profile skills.
4. Domain nodes and `BELONGS_TO_DOMAIN` edges from the domains the model assigned.
5. `RELATED_TO` edges from one model call per job version (a `SKILL_RELATIONS` background task queued after requirement extraction), kept only between skill nodes of the job. The call is optional: when it fails, the graph is drawn without these edges.
6. Skill names are normalised (lower case, trimmed, common aliases) so one skill is one node.
7. Each skill gets a coverage state: `COVERED`, `MISSING` or `EXTRA`.

## 9. Security

| Area | Approach |
|---|---|
| Passwords | BCrypt |
| Sessions | Stateless JWT; secret from `JWT_SECRET` |
| Roles | Path rules: `/recruiter/**` for recruiters; applicant endpoints for applicants; `/public/**` open |
| Ownership | Every query filters by the owner or company. Other people's resources return 404 |
| Uploads | Extension, content type, file signature and size checks; text extraction only |
| Prompt injection | Shield removes instruction-like lines and flags the CV; document text is wrapped in delimiters; the system prompt says to treat it as data; outputs must pass schema validation; scores come from code |
| Bias | Prompts exclude age, gender, ethnicity, religion, marital status and photos from evaluation |
| Privacy | CV text goes only to the configured model endpoint; logs never contain CV text |
| Secrets | Environment variables only; `.env.example` holds placeholders |

## 10. Configuration

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection |
| `JWT_SECRET`, `JWT_EXPIRY_MINUTES` | Token signing |
| `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` (optional) | Model endpoint |
| `LLM_TIMEOUT_SECONDS`, `LLM_MAX_ATTEMPTS`, `LLM_CONCURRENCY`, `LLM_FAULT_MODE` | Reliability |
| `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USER`, `RABBITMQ_PASSWORD` | Queue |
| `MAIL_ENABLED`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | Email; locally Mailpit catches it (SMTP 1025, inbox at http://localhost:8025) |
| `APP_PUBLIC_URL` | Frontend address used in email links |
| `CORS_ALLOWED_ORIGINS` | Frontend origin for CORS and WebSocket |
| `SPRING_PROFILES_ACTIVE` | `dev` (default) or `prod` |

### Environments and secrets

No secret is stored in the repository. The code reads every setting from environment variables; only the source of those variables changes per environment.

| Environment | Profile | Where values come from |
|---|---|---|
| Local development | `dev` | A git-ignored `.env` file in the repository root, copied from `.env.example`. The backend imports it and Docker Compose reads the same file |
| Shared or production | `prod` | Variables injected by the platform: container environment, CI/CD secrets or a secret manager. No `.env` file is read and there are no defaults |

| File | Content |
|---|---|
| `application.yaml` | Common settings with `${VARIABLE}` placeholders; no secrets |
| `application-dev.yaml` | Imports `.env`; local defaults for non-secret values; detailed health output |
| `application-prod.yaml` | No defaults; health details hidden |
| `.env.example` | Every variable with a placeholder value |

- A required variable that is missing stops the application at startup instead of failing later.
- `prod` ignores `LLM_FAULT_MODE`.
- Secrets never appear in logs, error responses or the frontend. The Angular app holds no secrets; it only calls relative `/api` and `/ws` paths.
- Each developer has their own `.env`. Share real values through a private channel, never through Git.

## 11. Decisions

| Decision | Reason |
|---|---|
| Modular monolith | One deployable; fastest to build and demo |
| MongoDB instead of a relational database | Profiles, matches, roadmaps and graphs are nested JSON. Integrity comes from unique indexes and service checks |
| RabbitMQ for AI tasks | Controlled concurrency, fast HTTP responses, tasks survive a restart |
| WebSocket events with REST as source of truth | Instant progress updates; a missed event cannot cause wrong data |
| Code-based scoring | Deterministic and explainable |
| No keyword fallback for matching | A failed analysis is reported as failed, not replaced with a weaker guess |
