# Features

The agreed scope. Effort is a rough estimate for both developers together.

**Status: approved on 2026-12-04.** Sections A to E are the scope for this build. Items marked "Optional, phase 5" are built only if time remains. A change to this list is a scope change: update this file and tell the other developer.

## A. Mandatory challenge features

| # | Feature | What the user sees | Effort |
|---|---|---|---|
| A1 | CV ingestion | Upload PDF or TXT; structured profile appears when processing ends | 30 min |
| A2 | Career gap analysis | Side-by-side: What You Have / What You Haven't Demonstrated / Partial, with evidence per requirement | 40 min |
| A3 | Requirement coverage score | A percentage with "how this was calculated" | 10 min |
| A4 | Upskilling roadmap | Timeline for the chosen timeframe with milestones and checkpoints | 30 min |
| A5 | Multi-CV evaluation | Upload several CVs against a job; one result card per candidate | 30 min |
| A6 | Candidate comparison | Requirement-by-candidate matrix, AI explanation and an advisory recommendation | 30 min |
| A7 | Skill knowledge graph | Interactive graph with filters and node details | 40 min |
| A8 | AI resilience | Retries, validation, repair, FAILED state with a Retry button | 30 min |

## B. Platform features

| # | Feature | What the user sees | Effort |
|---|---|---|---|
| B1 | Authentication and roles | Register, log in, role-based dashboards | 30 min |
| B2 | Company profile | Recruiter creates and edits the company | 15 min |
| B3 | Job management | Create, edit, publish, close | 25 min |
| B4 | Public website | Home, job list with search and filters, job details, company page | 35 min |
| B5 | Job applications | Apply with a CV; track status | 20 min |
| B6 | Application management | Recruiter views applicants and changes status | 20 min |
| B7 | Analysis history | List of earlier analyses and roadmaps | 10 min |

## C. Features that make the platform unique

| # | Feature | How it works | Why it stands out | Effort | Decision |
|---|---|---|---|---|---|
| C1 | **Prompt-injection shield** | Code scans CV text for instruction-like phrases ("ignore previous instructions", "rank me first"). Matching lines are removed before the model sees them, the CV gets a warning badge, and all document text is wrapped in delimiters | Strong security story; almost no team builds it | 20 min | Approved |
| C2 | **Evidence verification** | Each evidence quote returned by the model is searched for in the CV text. A match without real evidence is downgraded to UNVERIFIABLE | Shows the model cannot invent qualifications | 15 min | Approved |
| C3 | **Project-based gap closing** | The roadmap includes 1-2 portfolio projects, each listing the gaps it closes, deliverables and a resume bullet to add afterwards | More useful than a list of courses; no extra model call | 10 min | Approved |
| C4 | **Timeline checks** | The model extracts job dates; code detects gaps over 6 months, overlapping roles and impossible dates. Shown to recruiters as "points to verify", never as a rejection reason | The model reads, code decides | 20 min | Approved |
| C5 | **AI failure simulator** | A development-only setting makes the AI layer return malformed JSON, time out or fail, to demonstrate recovery live | Needed for acceptance workflow 5 | 10 min | Approved |
| C6 | **Natural-language candidate search** | Recruiter types "who has cloud experience and led a team?". The model returns filters as JSON; code runs them over the stored evaluations | Impressive in a demo | 30 min | Approved as optional, phase 5 |
| C7 | **Interview questions** | Questions that target each candidate's partial and unverifiable requirements | Small addition to the evaluation | 15 min | Approved as optional, phase 5 |
| C8 | **CV improvement suggestions** | Suggestions to describe existing experience better; never to add anything untrue | Requested in the brief as optional | 15 min | Approved as optional, phase 5 |

## D. Infrastructure choices

All approved. D5 and D6 were added on request.

| # | Item | Proposal | Cost | Decision |
|---|---|---|---|---|
| D1 | **RabbitMQ task queue** | AI work is published to a queue and handled by 2 consumers. Gives controlled concurrency, survives restarts and keeps HTTP requests fast | 25 min, one more container | Approved. If it causes trouble, switch to an in-process thread pool behind the same interface (10 min) |
| D2 | **Email notifications** | Mail on application submitted and status changed, sent through the queue. Mailpit in Docker catches mail locally | 25 min | Approved as optional, phase 5 |
| D3 | **MongoDB** | Already set up. Extracted profiles and analysis results are nested JSON, which fits documents well | none | Approved |
| D4 | **Cytoscape.js and custom UI components** | Graph drawing; UI built from the Figma designs on shared design tokens (Angular Material was planned but not needed, so it was removed) | none | Approved |
| D5 | **WebSocket status updates** | The server pushes a small event when a CV, analysis, roadmap, evaluation, comparison or application changes status. The page then reloads that item through REST | 30 min across both sides | Added, phase 1 |
| D6 | **Environment-based secrets** | `dev` profile reads a git-ignored `.env`; `prod` profile takes variables from the platform and has no defaults. `.env.example` lists every variable | done | Added |

## E. Simplifications (approved)

| # | Simplification | Reason |
|---|---|---|
| E1 | One recruiter owns one company | No membership management |
| E2 | A custom job description is stored as a private job | One analysis path for published and custom jobs |
| E3 | Direct CV uploads attach to a job (a draft job works as a custom description) | No separate evaluation-session entity |
| E4 | PDF and TXT only; pasted text for custom job descriptions | No DOCX or OCR |
| E5 | WebSocket events only say "this item changed"; data always comes from REST | A missed event cannot show wrong data |
| E6 | Company logo is a URL | No image upload |
| E7 | The shield detects injected text by its wording, not by font colour | Hidden text still appears in extracted text, so wording is enough |

## Cut order if time runs short

C6, D2, C7, C8, B7, advanced filters in B4, RELATED_TO edges in A7. (Nothing was cut in the end: all of these are built.)
