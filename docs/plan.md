# Development plan

About 4 hours remain. Each phase delivers a working vertical flow on both sides. Developer 1 owns the backend, Developer 2 owns the frontend. The contract is [api.md](api.md).

Rule: when a phase passes its end time, cut its "cut first" items and move on.

| Phase | Time | Goal |
|---|---|---|
| 0 | 0:00-0:10 | Approve scope and API contract |
| 1 | 0:10-0:55 | Foundation |
| 2 | 0:55-1:50 | Applicant flow |
| 3 | 1:50-2:45 | Recruiter flow |
| 4 | 2:45-3:15 | Recruitment platform |
| 5 | 3:15-3:35 | Extras |
| 6 | 3:35-4:00 | Hardening and delivery |

## Phase 0: Scope

Done.

- [features.md](features.md) is approved as written.
- [api.md](api.md) is the contract. The endpoints built in phase 1 (auth, profile, development tools, real-time events) match it. A later change to the contract is announced to the other developer and updated in the file in the same commit.

## Phase 1: Foundation

| Backend | Frontend |
|---|---|
| Docker: RabbitMQ (`.env.example` and profiles are done) | Angular project in `frontend/`, design tokens and base styles (Angular Material was dropped: the Figma designs use custom components), dev proxy to `:8080` |
| Spring Security with JWT, register, login, `/me` | Login and register pages |
| Global error handler, CORS, validation | Auth service, token interceptor, role guards, error toast |
| `LlmClient`: timeout, retries, schema, validation, repair, fault simulator | Three layout shells: public, applicant, recruiter (sidebar navigation) |
| Task queue: publisher, consumers, status handling | Shared status component (pending, processing, failed with Retry) |
| WebSocket endpoint with token check; status event publisher | Realtime service and `watchResource` helper |
| File validation and text extraction (PDFBox) | Typed API services and models from the contract |

**Done when:** a user can register, log in and reach the right dashboard; a test task goes through the queue and the model, and its status event reaches the browser.
**Cut first:** WebSocket. The 10-second refresh in `watchResource` keeps every flow working without it.

## Phase 2: Applicant flow (workflows 1 and 2)

| Backend | Frontend |
|---|---|
| CV upload, list, delete; profile extraction | My CVs page with upload and status |
| Injection shield; evidence verification | Warning badge on flagged CVs |
| Job requirement extraction (shared) | New analysis page: pick CV, pick job or paste description |
| Gap analysis: matching, score, insights | Result page: side-by-side columns, partial section, evidence, score with explanation |
| Roadmap with portfolio projects | Roadmap form and timeline view |
| Lists for history | Analysis and roadmap history |

**Done when:** workflow 2 works end to end with a custom job description.
**Cut first:** history pages.

## Phase 3: Recruiter flow (workflow 4)

| Backend | Frontend |
|---|---|
| Company upsert; job create, edit, publish, close | Company profile form; job list and job form |
| Multi-CV upload and evaluations | Candidate evaluation page: upload several files, result cards |
| Timeline checks | "Points to verify" on the cards |
| Comparison: matrix and AI explanation | Comparison matrix with colour-coded cells and explanation |
| Graph builder | Knowledge graph page with Cytoscape.js, filters, details panel |

**Done when:** workflow 4 works end to end.
**Cut first:** RELATED_TO edges, graph filters beyond candidate.

## Phase 4: Recruitment platform (workflows 1 and 3)

| Backend | Frontend |
|---|---|
| Public job and company endpoints with search and filters | Home, job list, job details, company page |
| Applications: apply, list, duplicate protection | Apply dialog; My Applications |
| Recruiter application list and status change; evaluation created on apply | Applications table with status menu and link to evaluation |
| Profile update | Profile page |

**Done when:** workflows 1 and 3 work end to end.
**Cut first:** advanced filters, profile page.

## Phase 5: Extras (only what was approved)

In this order: natural-language search, email notifications, interview questions, CV suggestions.

## Phase 6: Hardening and delivery

- Run all five acceptance workflows; fix what breaks.
- Demonstrate workflow 5 with the fault simulator.
- Seed data: demo users, a company, jobs and synthetic CVs.
- README: setup, diagrams, scoring, validation and retry strategy, limitations, contributions.
- Merge `dev` into `main`.

No new features in this phase.

## Working agreement

- One feature branch per phase and side, for example `feature/be-foundation` and `feature/fe-foundation`; merge into `dev` at the end of each phase.
- Backend work stays in `backend/`, frontend work in `frontend/`, so merges do not conflict.
- The frontend can build against the JSON examples in [api.md](api.md) before an endpoint is ready.
