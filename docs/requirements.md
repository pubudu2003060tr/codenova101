# Requirements

AI-Powered Recruitment and Career Development Platform. Built for the R&D Kickoff Innovation Challenge (5 hours, 2 developers, mandatory model `gemma4:26b`).

**Value:** a recruitment platform that helps companies evaluate candidates and also helps applicants become better-qualified candidates.

Priority: **P1** mandatory challenge feature, **P2** platform feature, **P3** only if time permits. Phase numbers refer to [plan.md](plan.md).

## 1. Roles

| Role | Access |
|---|---|
| Visitor | Browse published jobs and company profiles |
| Applicant | Own profile, CVs, analyses, roadmaps, applications |
| Recruiter | Own company, its jobs, received applications, evaluations, graph |

## 2. Functional requirements

### Authentication and access

| ID | Requirement | P | Phase |
|---|---|---|---|
| AUTH-1 | Register and log in with email and password, as Applicant or Recruiter | P2 | 1 |
| AUTH-2 | JWT-based sessions; passwords stored as BCrypt hashes | P2 | 1 |
| AUTH-3 | Role-based access to every non-public endpoint | P2 | 1 |
| AUTH-4 | Ownership checks: users reach only their own resources; recruiters only their own company's data | P2 | 1 onward |
| AUTH-5 | View and update own profile (name, title, contact, links) | P2 | 4 |

### Public website

| ID | Requirement | P | Phase |
|---|---|---|---|
| PUB-1 | Home page: intro, job search, recent jobs, featured companies, calls to action | P2 | 4 |
| PUB-2 | Job listing with keyword search and filters (company, category, location, employment type) | P2 | 4 |
| PUB-3 | Job details page with two separate actions: Analyse My CV, Apply for This Job | P2 | 4 |
| PUB-4 | Public company profile with its open jobs | P2 | 4 |

### Applicant

| ID | Requirement | P | Phase |
|---|---|---|---|
| CV-1 | Upload a CV (text-based PDF or TXT, up to 5 MB) | P1 | 2 |
| CV-2 | List, view, delete own CVs; reuse a CV across analyses | P2 | 2 |
| CV-3 | Extract text and build a structured candidate profile with the AI model (skills, experience, education, certifications, projects, domains, evidence) | P1 | 2 |
| CV-4 | Reject invalid, unsupported, empty and unreadable (scanned) files with clear messages | P1 | 2 |
| GAP-1 | Analyse a CV against a published job | P1 | 2 |
| GAP-2 | Analyse a CV against a custom job description (pasted text) | P1 | 2 |
| GAP-3 | Requirement-level result: MATCHED, PARTIALLY_MATCHED, NOT_DEMONSTRATED or UNVERIFIABLE, with CV evidence and explanation | P1 | 2 |
| GAP-4 | Side-by-side view: What You Have, What You Haven't Demonstrated, and partial matches shown separately | P1 | 2 |
| GAP-5 | Strengths, areas to improve and actionable recommendations | P1 | 2 |
| GAP-6 | Requirement coverage score calculated by the backend, with the calculation explained | P1 | 2 |
| MAP-1 | Personalised roadmap for a chosen timeframe (4 weeks, 3 months, 6 months, custom) and optional hours per week | P1 | 2 |
| MAP-2 | Roadmap content: objectives, prioritised gaps, milestones, topics, prerequisites, exercises, outcomes, checkpoints; required gaps before preferred | P1 | 2 |
| MAP-3 | Project-based gap closing: 1-2 portfolio projects that close several gaps, with deliverables and a resume bullet | P1 | 2 |
| APP-1 | Apply to a published job with a selected CV; one application per job | P2 | 4 |
| APP-2 | View own applications with date and status | P2 | 4 |
| APP-3 | Analysing never submits a CV; applying is an explicit action | P2 | 4 |
| HIS-1 | View previous analyses and roadmaps; reuse validated results | P2 | 2 |
| SUG-1 | CV improvement suggestions that never encourage fabrication | P3 | 5 |

### Recruiter

| ID | Requirement | P | Phase |
|---|---|---|---|
| COM-1 | Create and edit own company profile | P2 | 3 |
| JOB-1 | Create, edit, publish and close job vacancies | P2 | 3 |
| JOB-2 | Extract and normalise structured requirements from the job with the AI model; reuse them everywhere | P1 | 2 |
| JOB-3 | Re-extract requirements and mark dependent results outdated when the job text changes | P2 | 3 |
| EVA-1 | Upload multiple CVs directly against a job; no applicant account needed | P1 | 3 |
| EVA-2 | Individual evaluation per candidate: coverage, matches, evidence, strengths, points to verify | P1 | 3 |
| EVA-3 | One failed CV does not affect the others; each can be retried | P1 | 3 |
| CMP-1 | Compare selected candidates in a requirement-by-candidate matrix using the same requirements | P1 | 3 |
| CMP-2 | AI explanation of similarities, differences, trade-offs and points to verify, plus the most compatible candidate by evidence coverage with reasoning | P1 | 3 |
| CMP-3 | Recommendation is advisory; the recruiter makes the decision | P1 | 3 |
| GRA-1 | Skill knowledge graph: Candidate, Job, Skill, Domain and Qualification nodes with typed relationships | P1 | 3 |
| GRA-2 | Graph filters (candidate, skill, domain), node details, colours by node type and coverage state | P1 | 3 |
| RAP-1 | View applications per job with submitted CV and evaluation | P2 | 4 |
| RAP-2 | Change application status manually: SUBMITTED, UNDER_REVIEW, SHORTLISTED, REJECTED, ACCEPTED | P2 | 4 |

### Differentiating features

| ID | Requirement | P | Phase |
|---|---|---|---|
| SEC-1 | Prompt-injection shield: detect instruction-like text in CVs, remove it before the model sees it, show a warning badge | P1 | 2 |
| SEC-2 | Evidence verification: every evidence quote from the model is checked against the CV text | P1 | 2 |
| FLG-1 | Timeline checks: employment gaps, overlapping jobs and inconsistent dates, extracted by the model and checked by code | P2 | 3 |
| NLS-1 | Natural-language candidate search: the model converts a question to filters; code runs them | P3 | 5 |
| INT-1 | Suggested interview questions per candidate | P3 | 5 |
| MAIL-1 | Email to the applicant when an application is submitted or its status changes | P3 | 5 |

## 3. AI requirements

| ID | Requirement |
|---|---|
| AI-1 | All AI features use `gemma4:26b`. No other model, including as a fallback |
| AI-2 | One reusable AI layer; controllers and the frontend never call the model |
| AI-3 | Structured JSON output with a schema for every operation |
| AI-4 | Configurable timeout, bounded retries with delay, output validation, one repair attempt |
| AI-5 | On final failure: controlled `FAILED` state, clear message, retry action, earlier results kept, nothing invented |
| AI-6 | Extract each CV profile and each job's requirements once; reuse them |
| AI-7 | Controlled concurrency for multi-CV processing |
| AI-8 | Document text is untrusted data, wrapped in delimiters, never treated as instructions |
| AI-9 | Model-generated identifiers and relationships are validated before saving |
| AI-10 | Personal characteristics unrelated to the job are excluded from evaluation |
| AI-11 | Failures are logged without CV content |
| AI-12 | Scores come from backend code, never from the model |

## 4. Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-1 | The application never crashes on a bad or missing model response |
| NFR-2 | Long operations are asynchronous with states PENDING, PROCESSING, COMPLETED, FAILED |
| NFR-3 | No secrets in the repository; configuration from environment variables; `.env.example` provided; separate `dev` and `prod` profiles |
| NFR-4 | CVs and analyses are private; recruiters see only CVs submitted to their company or uploaded by them |
| NFR-5 | CV data goes only to the company-provided model endpoint |
| NFR-6 | Upload validation by type, size and content |
| NFR-7 | Deleting a CV deletes its file, profile and analyses |
| NFR-8 | Demo data is synthetic |
| NFR-9 | README covers setup, architecture, AI flow, scoring and limitations |
| NFR-10 | Both developers have their own commits |
| NFR-11 | Status changes of background work reach the user in real time over an authenticated WebSocket |

## 5. Out of scope

OCR for scanned PDFs, DOCX, several recruiters per company, password reset, email verification, real-time chat, payments, roadmap progress tracking, advanced dashboard statistics, graph database.

## 6. Acceptance workflows

1. **Applicant career development:** register, browse jobs, pick a job, upload a CV, see the gap analysis, generate a roadmap, optionally apply.
2. **External job analysis:** upload a CV, paste a custom job description, get the gap analysis and roadmap.
3. **Company recruitment:** register, create a company, publish a job, receive applications, view evaluations, compare, view the graph, change statuses.
4. **Direct multi-CV evaluation:** pick a job, upload several CVs, view evaluations, comparison and graph.
5. **AI failure demonstration:** simulate a bad or failed model response; the system retries, stays up, shows a clear message, keeps earlier results and allows a retry.
