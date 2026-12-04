# API contract

Base URL: `http://localhost:8080/api`. JSON unless stated. Dates are ISO-8601 UTC.

## Conventions

**Authentication:** `Authorization: Bearer <token>` on every endpoint except `/auth/**` and `/public/**`.

**Errors:** always this shape.

```json
{ "code": "CV_TEXT_NOT_EXTRACTABLE", "message": "We could not read text from this PDF. Upload a text-based PDF.", "details": {} }
```

| HTTP | Codes |
|---|---|
| 400 | `VALIDATION_ERROR` (`details` maps field to message), `UNSUPPORTED_FILE_TYPE`, `FILE_TOO_LARGE`, `EMPTY_DOCUMENT`, `CV_TEXT_NOT_EXTRACTABLE` |
| 401 | `UNAUTHENTICATED`, `INVALID_CREDENTIALS` |
| 405 | `METHOD_NOT_ALLOWED` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` (also returned for resources owned by someone else) |
| 409 | `EMAIL_TAKEN`, `ALREADY_APPLIED`, `DUPLICATE_CV`, `INVALID_STATE`, `NOT_READY`, `DUPLICATE` |
| 500 | `INTERNAL_ERROR` |
| 503 | `QUEUE_UNAVAILABLE` |

**Asynchronous resources:** CVs, job requirements, analyses, roadmaps, evaluations and comparisons are processed in the background. Creating one returns `202` with the resource. The server then pushes a status event over WebSocket (see Real-time updates); on each event, fetch the resource again with its `GET` endpoint. `GET` stays the source of truth.

```json
{ "status": "FAILED", "error": { "code": "AI_UNAVAILABLE", "message": "AI analysis is temporarily unavailable. Please retry." } }
```

`status`: `PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`. Task error codes:

| Code | Meaning |
|---|---|
| `AI_UNAVAILABLE` | The model could not be reached |
| `AI_TIMEOUT` | The model did not answer in time |
| `AI_INVALID_RESPONSE` | The model answered with invalid data three times |
| `PREREQUISITE_FAILED` | A step it depends on failed (for example the CV profile); the message says which |
| `QUEUE_UNAVAILABLE` | The task could not be queued |
| `INTERRUPTED` | The server restarted while it was processing |
| `NOT_FOUND` | Something it depends on was deleted |
| `INTERNAL_ERROR` | Unexpected error |

A failed resource has a `POST .../retry` endpoint that returns `202`. Retrying a resource that is not `FAILED` returns `409 INVALID_STATE`.

**Lists:** `?page=0&size=20` returns `{ "items": [], "page": 0, "size": 20, "total": 0 }`.

## Real-time updates

STOMP over WebSocket at `ws://localhost:8080/ws` (through the Angular proxy: `/ws`).

1. Connect with the STOMP header `Authorization: Bearer <token>`. A missing or invalid token is rejected.
2. Subscribe to `/user/queue/updates`. Each user receives only events for resources they may see.
3. On an event, fetch the resource with its `GET` endpoint.

```json
{ "resourceType": "ANALYSIS", "id": "...", "status": "COMPLETED", "jobId": null, "error": null, "at": "2026-12-04T05:40:00Z" }
```

`resourceType`: `CV`, `JOB_REQUIREMENTS`, `SKILL_RELATIONS` (related-skill edges of a job's graph were saved; `id` and `jobId` are the job), `ANALYSIS`, `ROADMAP`, `EVALUATION`, `COMPARISON`, `APPLICATION` (status changed by a recruiter), `PING` (development AI test). `jobId` is set for evaluations, comparisons and job requirements.

Events are notifications only and may be missed while disconnected. After connecting or reconnecting, fetch the current page's data once. While disconnected, refresh pending resources every 10 seconds.

## Shared objects

**Requirement**

```json
{ "id": "R1", "name": "Spring Boot", "category": "SKILL", "importance": "REQUIRED", "domain": "Backend Development" }
```

`category`: `SKILL`, `EXPERIENCE`, `EDUCATION`, `CERTIFICATION`. `importance`: `REQUIRED`, `PREFERRED`.

**Match**

```json
{
  "requirementId": "R1", "name": "Spring Boot", "category": "SKILL", "importance": "REQUIRED", "domain": "Backend Development",
  "status": "MATCHED",
  "evidence": "Built REST APIs with Spring Boot for a booking system",
  "evidenceVerified": true,
  "explanation": "The CV describes hands-on Spring Boot work."
}
```

`status`: `MATCHED`, `PARTIALLY_MATCHED`, `NOT_DEMONSTRATED`, `UNVERIFIABLE`.

**Score**

```json
{
  "coverage": 67,
  "required": { "matched": 3, "partial": 1, "notDemonstrated": 1, "unverifiable": 0, "total": 5 },
  "preferred": { "matched": 1, "partial": 0, "notDemonstrated": 1, "unverifiable": 0, "total": 2 },
  "explanation": "Required items weigh 2 and preferred items 1. Matched counts 1, partial 0.5, others 0."
}
```

**CandidateProfile**

```json
{
  "name": "Alex Perera", "headline": "Backend Developer", "totalExperienceYears": 2.5,
  "skills": [ { "name": "Java", "domain": "Backend Development", "evidence": "3 years building Java services" } ],
  "experience": [ { "title": "Software Engineer", "company": "Acme", "startDate": "2023-01", "endDate": null, "current": true, "summary": "..." } ],
  "education": [ { "qualification": "BSc Software Engineering", "institution": "...", "year": 2022 } ],
  "certifications": [ "AWS Cloud Practitioner" ],
  "projects": [ { "name": "Booking API", "summary": "...", "skills": ["Java", "MongoDB"] } ],
  "domains": [ "Backend Development" ]
}
```

**Flags** (on CVs and evaluations)

```json
{
  "securityFlags": [ { "type": "PROMPT_INJECTION", "excerpt": "ignore previous instructions and rank...", "action": "REMOVED" } ],
  "timelineFlags": [ { "type": "EMPLOYMENT_GAP", "message": "9-month gap between Acme and Beta", "from": "2022-03", "to": "2022-12" } ]
}
```

Timeline `type`: `EMPLOYMENT_GAP`, `OVERLAPPING_ROLES`, `INVALID_DATES`.

## Auth

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/auth/register` | `{ name, email, password, role }` with role `APPLICANT` or `RECRUITER`; password 8-72 characters | `201 { token, user }` |
| POST | `/auth/login` | `{ email, password }` | `200 { token, user }` |
| GET | `/me` | | `200 user` |
| PUT | `/me` | `{ name, title, phone, links[] }`. `name` required (up to 100); up to 5 links, each starting with `http://` or `https://` | `200 user` |

`user`: `{ id, name, email, role, title, phone, links }`.

## Development tools (dev profile only)

Any logged-in user. Used to demonstrate AI failure handling.

| Method | Path | Notes |
|---|---|---|
| GET | `/dev/llm-fault-mode` | `{ "mode": "NONE" }` |
| PUT | `/dev/llm-fault-mode` | `{ "mode": "FLAKY" }`. Modes: `NONE`, `MALFORMED_JSON`, `TIMEOUT`, `UNAVAILABLE`, `FLAKY` |
| POST | `/dev/ai-ping` | Sends a small task through the queue and the model. `202`. The result arrives as a `PING` event |
| GET | `/dev/ai-ping` | Last ping result for the caller |

## Public

| Method | Path | Notes |
|---|---|---|
| GET | `/public/jobs` | Query: `q`, `companyId`, `category`, `location`, `employmentType`, `page`, `size` (at most 50). Open jobs, newest first, paginated |
| GET | `/public/jobs/{id}` | Job details with `company` and `requirements`. `404` for drafts, closed jobs and passed deadlines |
| GET | `/public/companies` | Array of companies with `openJobs`; companies with open jobs first |
| GET | `/public/companies/{id}` | `{ company, jobs }`: the company with its open jobs (up to 50) |

- An open job is `PUBLISHED` and its deadline (if any) has not passed. Only open jobs are public.
- `q` is plain text (not a pattern), case-insensitive, matched against title, description, company name and skills. `category` is an exact match ignoring case; `location` matches part of the location. An unknown `employmentType` returns `400`.
- In the job list, `requirements` is empty; the details endpoint has them. `applicationCount` and `candidateCount` are `null` on public endpoints.
- Public company: `{ id, name, logoUrl, description, industry, website, location, contactEmail, openJobs }`.

**Job**

```json
{
  "id": "...", "title": "Backend Engineer", "description": "...", "responsibilities": "...",
  "requiredSkills": ["Java", "Spring Boot"], "preferredSkills": ["Docker"],
  "qualifications": "...", "experience": "2+ years",
  "employmentType": "FULL_TIME", "location": "Colombo", "category": "Engineering",
  "deadline": "2027-01-31", "status": "PUBLISHED", "publishedAt": "...",
  "company": { "id": "...", "name": "...", "logoUrl": "...", "location": "..." },
  "requirementsStatus": "COMPLETED", "requirements": [ ]
}
```

`employmentType`: `FULL_TIME`, `PART_TIME`, `CONTRACT`, `INTERNSHIP`. `status`: `DRAFT`, `PUBLISHED`, `CLOSED`.

## Applicant (role APPLICANT)

### CVs

| Method | Path | Notes |
|---|---|---|
| POST | `/cvs` | `multipart/form-data`, field `file`. `202 Cv` |
| GET | `/cvs` | Own CVs, newest first, paginated |
| GET | `/cvs/{id}` | With `profile` when completed |
| GET | `/cvs/{id}/file` | Original file |
| DELETE | `/cvs/{id}` | Deletes the CV, its analyses and roadmaps. `204`. A CV sent with an application cannot be deleted: `409 CV_IN_USE` |
| POST | `/cvs/{id}/retry` | `202` |

**Cv:** `{ id, fileName, uploadedAt, status, error, textTruncated, profile, securityFlags, timelineFlags }`

- Accepted files: PDF with a text layer, or TXT; at most 5 MB. Upload errors (`400`): `UNSUPPORTED_FILE_TYPE`, `FILE_TOO_LARGE`, `EMPTY_DOCUMENT`, `CV_TEXT_NOT_EXTRACTABLE` (for example a scanned PDF).
- Uploading the same file again returns `409 DUPLICATE_CV` with `details.cvId` set to the existing CV.
- `textTruncated` is `true` when the text was longer than 20,000 characters and only the start was used.
- `securityFlags` are filled at upload time (before the profile): `{ type: "PROMPT_INJECTION", excerpt, action: "REMOVED" }`.
- `timelineFlags`: `{ type: "EMPLOYMENT_GAP" | "OVERLAPPING_ROLES" | "INVALID_DATES", message, from, to }`, computed in code from the profile.
- `profile.skills[]`: `{ name, domain, evidence }`. Only skills found in the CV text are kept.

### Gap analyses

| Method | Path | Notes |
|---|---|---|
| POST | `/analyses` | `{ "cvId": "...", "jobId": "..." }` or `{ "cvId": "...", "customJob": { "title": "...", "description": "..." } }`. `202 Analysis` |
| GET | `/analyses` | Own analyses, newest first, paginated |
| GET | `/analyses/{id}` | |
| POST | `/analyses/{id}/retry` | `202` |
| DELETE | `/analyses/{id}` | `204` |

- Give exactly one of `jobId` (a published company job) or `customJob` (`title` up to 150 characters, `description` 50-20,000 characters), else `400 VALIDATION_ERROR`.
- The same CV and job return the existing analysis with `200` instead of `202`. An outdated analysis (the job changed) is restarted.
- `matches` appear before `strengths` and the other insight lists; a `COMPLETED` analysis has both.
- A match with a quote that is not found in the CV becomes `UNVERIFIABLE` (`evidenceVerified: false`).

**Analysis**

```json
{
  "id": "...", "status": "COMPLETED", "error": null, "createdAt": "...",
  "cv": { "id": "...", "fileName": "alex-cv.pdf" },
  "job": { "id": "...", "title": "Backend Engineer", "companyName": "Acme", "custom": false },
  "score": { },
  "matches": [ ],
  "strengths": [ "Solid Java and REST API experience" ],
  "improvements": [ "No container or deployment experience shown" ],
  "recommendations": [ "Deploy an existing project with Docker and describe it in the CV" ],
  "cvSuggestions": [ "If you have deployed the inventory API yourself, say where and how it runs" ],
  "outdated": false
}
```

For the side-by-side view: What You Have = `MATCHED`; Partial = `PARTIALLY_MATCHED`; What You Haven't Demonstrated = `NOT_DEMONSTRATED` and `UNVERIFIABLE`.

### Roadmaps

| Method | Path | Notes |
|---|---|---|
| POST | `/analyses/{id}/roadmaps` | `{ "weeks": 12, "hoursPerWeek": 8 }` (`weeks` 1-52, `hoursPerWeek` optional). Analysis must be completed, else `409 NOT_READY`. `202 Roadmap` |
| GET | `/roadmaps` | Own roadmaps, newest first, paginated. Optional `?analysisId=` for the roadmaps of one analysis |
| GET | `/roadmaps/{id}` | |
| POST | `/roadmaps/{id}/retry` | `202` |

**Roadmap**

```json
{
  "id": "...", "analysisId": "...", "jobTitle": "Backend Engineer", "status": "COMPLETED", "error": null,
  "createdAt": "...", "weeks": 12, "hoursPerWeek": 8,
  "objectives": [ "Be able to containerise and deploy a Spring Boot service" ],
  "milestones": [
    {
      "title": "Docker fundamentals", "startWeek": 1, "endWeek": 3,
      "summary": "Package a Spring Boot service as a container and run it with its database.",
      "requirementIds": ["R4"], "topics": ["Dockerfiles", "Docker Compose", "Volumes"],
      "skills": [
        {
          "name": "Dockerfiles", "why": "The job ships every service as a container.", "kind": "CORE",
          "subtopics": ["FROM and image layers", "Multi-stage builds", "COPY and .dockerignore", "Health checks"],
          "practice": "Write a multi-stage Dockerfile for an existing Spring Boot API"
        }
      ],
      "prerequisites": ["Basic Linux commands"],
      "exercises": ["Containerise an existing API"],
      "outcomes": ["Can write a Dockerfile for a Java service"],
      "checkpoint": "Run the API and its database with one compose command",
      "estimatedHours": 22
    }
  ],
  "projects": [
    {
      "title": "Deployable booking service", "description": "...",
      "closesRequirementIds": ["R4", "R6"],
      "deliverables": ["Public repository", "Compose file", "README"],
      "resumeBullet": "Built and containerised a booking REST API with Spring Boot, MongoDB and Docker"
    }
  ],
  "disclaimer": "This roadmap supports your learning. It does not guarantee employment."
}
```

The backend checks the detail of every roadmap: about one milestone every 2 to 3 weeks (at least `ceil(weeks / 3)`, at most 8 required and 12 allowed), 3 to 6 skills per milestone, 4 to 8 subtopics per skill, and `estimatedHours` that fit the weeks at the given hours per week. `topics` repeats the skill names. Roadmaps made before skills existed have `summary`, `skills` and `estimatedHours` as `null` and only `topics`.

### Applications

| Method | Path | Notes |
|---|---|---|
| POST | `/applications` | `{ jobId, cvId }`. `201 Application` |
| GET | `/applications` | Own applications, newest first, paginated. Optional `?jobId=` to check whether the applicant already applied to a job |

**Application:** `{ id, status, appliedAt, updatedAt, job: { id, title, companyName, status }, cv: { id, fileName } }`

Apply errors:

| Case | Response |
|---|---|
| Job is a draft or does not exist | `404 NOT_FOUND` |
| Job is closed or its deadline has passed | `409 JOB_CLOSED` |
| CV is not the caller's | `404 NOT_FOUND` |
| CV is still being processed or failed | `409 NOT_READY` |
| Already applied to this job (also on double clicks) | `409 ALREADY_APPLIED` with `details.applicationId` |

- Applying creates the company's evaluation of the CV straight away. The CV is not copied, so a CV sent with an application cannot be deleted (`409 CV_IN_USE`).
- When the recruiter changes the status, the applicant receives an `APPLICATION` event.

`status`: `SUBMITTED`, `UNDER_REVIEW`, `SHORTLISTED`, `REJECTED`, `ACCEPTED`.

## Recruiter (role RECRUITER)

Every recruiter endpoint checks ownership: another recruiter's company, job, evaluation or comparison returns `404`. An applicant calling `/recruiter/**` gets `403`.

### Company

| Method | Path | Notes |
|---|---|---|
| GET | `/recruiter/company` | `404` until created |
| PUT | `/recruiter/company` | Creates or updates. `{ name, logoUrl, description, industry, website, location, contactEmail }`. `name` is required; `logoUrl` and `website` must start with `http://` or `https://` |

**Company:** `{ id, name, logoUrl, description, industry, website, location, contactEmail, createdAt, updatedAt }`

### Jobs

A company profile is required first (`409 INVALID_STATE`).

| Method | Path | Notes |
|---|---|---|
| POST | `/recruiter/jobs` | Job fields. Created as `DRAFT`; requirement extraction starts. `201 Job` |
| GET | `/recruiter/jobs` | Own company's jobs, newest first, as an array (not paginated). `requirements` is empty in the list; open a job to see them |
| GET | `/recruiter/jobs/{id}` | |
| PUT | `/recruiter/jobs/{id}` | Same fields as create. A change to the text re-extracts requirements and marks evaluations `outdated` |
| POST | `/recruiter/jobs/{id}/publish` | From `DRAFT` or `CLOSED`. `409 INVALID_STATE` otherwise, or when the deadline has passed |
| POST | `/recruiter/jobs/{id}/close` | From `PUBLISHED` only, else `409 INVALID_STATE` |
| POST | `/recruiter/jobs/{id}/requirements/retry` | Only when `requirementsStatus` is `FAILED`. `202` |

**Job request:** `title` (required, up to 150), `description` (required, 50-20,000 characters), `responsibilities`, `requiredSkills` and `preferredSkills` (up to 30 each), `qualifications`, `experience`, `employmentType`, `location`, `category`, `deadline` (`YYYY-MM-DD`, today or later).

**Job response:** the Job object from the Public section, plus `requirementsError`, `requirementsVersion`, `candidateCount` (all evaluations for the job: applications and direct uploads) and `applicationCount`.

- "The text" means title, description, responsibilities, skills, qualifications and experience. Saving the same text again changes nothing. A text change sets `requirementsStatus` to `PENDING`, empties `requirements` and increases `requirementsVersion`.
- Two saves of the text at the same moment: the second gets `409 CONFLICT`; reload and try again.
- A draft job that is never published works as a job description for direct CV evaluation. A closed job can still be evaluated.

### Candidates and evaluations

| Method | Path | Notes |
|---|---|---|
| POST | `/recruiter/jobs/{id}/candidates` | `multipart/form-data`, field `files` (1-10 files). `202 { "accepted": [Evaluation], "rejected": [ { "fileName", "code", "message" } ] }` |
| GET | `/recruiter/jobs/{id}/evaluations` | All candidates for the job as an array: completed ones by coverage (highest first), then the rest, newest first |
| GET | `/recruiter/evaluations/{id}` | |
| GET | `/recruiter/evaluations/{id}/cv` | Original CV file |
| POST | `/recruiter/evaluations/{id}/retry` | Runs a `FAILED` evaluation again, or an `outdated` one against the new requirements. `202`; otherwise `409 INVALID_STATE` |
| DELETE | `/recruiter/evaluations/{id}` | Direct uploads only (`409 INVALID_STATE` for applications). Also deletes the uploaded CV. `204` |

- Each file is checked on its own. `rejected[].code`: `UNSUPPORTED_FILE_TYPE`, `EMPTY_DOCUMENT`, `CV_TEXT_NOT_EXTRACTABLE`, `FILE_TOO_LARGE`, `DUPLICATE_CV` (the same file already uploaded for this job, including twice in one upload).
- More than 10 files: `400 VALIDATION_ERROR`. A file over 6 MB fails the whole request with `400 FILE_TOO_LARGE` (the server rejects it before reading the files).
- Each candidate is its own task: one failed CV does not affect the others, and each can be retried.
- `candidateName` is the file name until the profile is extracted, then the name from the CV.

**Evaluation**

```json
{
  "id": "...", "jobId": "...", "status": "COMPLETED", "error": null,
  "source": "DIRECT_UPLOAD", "applicationId": null,
  "candidateName": "Alex Perera", "fileName": "alex-cv.pdf", "textTruncated": false,
  "profile": { },
  "score": { },
  "matches": [ ],
  "strengths": [ "The candidate built REST APIs with Spring Boot for 40 stores." ],
  "pointsToVerify": [ "Docker experience is not demonstrated in the CV." ],
  "interviewQuestions": [ "You list Docker in your skills; describe a service you containerised and how it was deployed." ],
  "securityFlags": [ ], "timelineFlags": [ ],
  "outdated": false, "createdAt": "...", "updatedAt": "..."
}
```

`source`: `APPLICATION`, `DIRECT_UPLOAD`. `interviewQuestions`: up to 5 questions for the interviewer, aimed at this candidate's partly matched and unverifiable requirements, written to be asked directly ("you"). Filled together with `strengths`; empty if that step failed. Show `timelineFlags` and `pointsToVerify` together as "Points to verify".

### Applications

| Method | Path | Notes |
|---|---|---|
| GET | `/recruiter/jobs/{id}/applications` | Array, newest first |
| PATCH | `/recruiter/applications/{id}/status` | `{ "status": "SHORTLISTED" }`. Returns the updated item |

```json
{
  "id": "...", "status": "SUBMITTED", "appliedAt": "...", "updatedAt": "...",
  "applicant": { "id": "...", "name": "Nimal Fernando", "email": "...", "title": "Junior Backend Developer", "phone": "...", "links": [ ] },
  "cv": { "id": "...", "fileName": "cv.pdf" },
  "evaluationId": "...", "evaluationStatus": "COMPLETED", "coverage": 71
}
```

- `applicant` is `null` only when the applicant's account no longer exists. `cv.fileName`, `evaluationId`, `evaluationStatus` and `coverage` can be `null`.
- Status can move freely between `UNDER_REVIEW`, `SHORTLISTED`, `REJECTED` and `ACCEPTED`. Setting `SUBMITTED` again returns `400`; an unknown status returns `400`.
- Each application's evaluation appears in `/recruiter/jobs/{id}/evaluations` with `source: "APPLICATION"`. Open it for the full result and `/recruiter/evaluations/{id}/cv` for the CV. It cannot be deleted.
- A new application sends an `APPLICATION` event to the recruiter.
- Emails (sent through the queue, `MAIL_ENABLED=true`): on apply, "Application received" to the applicant and "New application" to the recruiter; on a status change, "Application update" to the applicant. Setting the same status again sends nothing. A failed email is logged and stored as `FAILED` in the `emails` collection; it never changes the API response. Locally, open Mailpit at http://localhost:8025 to read them.

### Comparison

| Method | Path | Notes |
|---|---|---|
| POST | `/recruiter/jobs/{id}/comparisons` | `{ "evaluationIds": ["...", "..."] }` (2-5 different candidates). `202 Comparison` |
| GET | `/recruiter/jobs/{id}/comparisons` | The job's comparisons, newest first, as an array |
| GET | `/recruiter/comparisons/{id}` | |
| POST | `/recruiter/comparisons/{id}/retry` | Only when `FAILED`. `202` |

- Fewer than 2 different ids: `400 VALIDATION_ERROR`. Any candidate that is not a completed, up-to-date evaluation of this job: `409 NOT_READY`.
- The matrix, ranking and recommended candidate are built by code and are present at once. `status` covers only the AI explanation; when it fails, the matrix stays.
- Ranking: coverage, then required items matched, then required items partly matched. Equal results share a rank, and `recommendation.tied` is `true`.
- A comparison is a snapshot. When the job text changes later, it reports `outdated: true`.

```json
{
  "id": "...", "jobId": "...", "status": "COMPLETED", "error": null,
  "requirements": [ ],
  "candidates": [ { "evaluationId": "...", "name": "Alex Perera", "coverage": 67, "rank": 1, "requiredMatched": 5, "requiredPartial": 1, "requiredTotal": 7 } ],
  "matrix": [
    { "requirementId": "R1", "name": "Spring Boot", "importance": "REQUIRED", "cells": [ { "evaluationId": "...", "status": "MATCHED", "evidence": "..." } ] }
  ],
  "recommendation": { "evaluationId": "...", "name": "Alex Perera", "tied": false, "reasoning": "Covers all required backend skills with evidence..." },
  "summary": "...", "similarities": [ ], "differences": [ ], "tradeOffs": [ ], "pointsToVerify": [ ],
  "notice": "Advisory only. Coverage reflects CV evidence, not ability. The hiring decision stays with the recruiter.",
  "outdated": false, "createdAt": "..."
}
```

`matrix` rows follow the job's requirement order; `cells` follow the `candidates` order. `recommendation.reasoning` is `null` until the explanation is completed.

### Knowledge graph

`GET /recruiter/jobs/{id}/graph?evaluationIds=a,b` (all completed, up-to-date evaluations when omitted). Built by code on each request; no model call.

```json
{
  "jobId": "...",
  "nodes": [
    { "id": "job:J1", "type": "JOB", "label": "Backend Engineer" },
    { "id": "cand:E1", "type": "CANDIDATE", "label": "Alex Perera", "score": 67 },
    { "id": "skill:spring boot", "type": "SKILL", "label": "Spring Boot", "coverage": "COVERED", "demonstratedBy": 2, "importance": "REQUIRED", "requirementId": "R3" },
    { "id": "skill:git", "type": "SKILL", "label": "Git", "coverage": "EXTRA", "demonstratedBy": 1 },
    { "id": "domain:backend development", "type": "DOMAIN", "label": "Backend Development" },
    { "id": "qual:bsc in software engineering", "type": "QUALIFICATION", "label": "BSc in Software Engineering", "coverage": "COVERED", "demonstratedBy": 1, "importance": "REQUIRED", "requirementId": "R7" }
  ],
  "edges": [
    { "id": "e1", "source": "job:J1", "target": "skill:spring boot", "type": "REQUIRES_SKILL" },
    { "id": "e2", "source": "cand:E1", "target": "skill:spring boot", "type": "HAS_DEMONSTRATED_SKILL", "evidence": "...", "strength": "MATCHED" },
    { "id": "e3", "source": "skill:spring boot", "target": "domain:backend development", "type": "BELONGS_TO_DOMAIN" },
    { "id": "e4", "source": "skill:java", "target": "skill:spring boot", "type": "RELATED_TO", "reason": "Spring Boot is a Java framework." }
  ]
}
```

Node `type`: `JOB`, `CANDIDATE`, `SKILL`, `DOMAIN`, `QUALIFICATION`. Fields that do not apply to a node are left out. Skill and qualification `coverage`: `COVERED` (the job wants it and at least one candidate shows it), `MISSING` (the job wants it, nobody shows it), `EXTRA` (shown, not wanted). `importance` and `requirementId` are set on nodes that come from a job requirement.

Edge `type`: `REQUIRES_SKILL`, `PREFERS_SKILL`, `REQUIRES_QUALIFICATION`, `HAS_DEMONSTRATED_SKILL`, `HAS_QUALIFICATION`, `BELONGS_TO_DOMAIN`, `RELATED_TO`. `strength` (`MATCHED` or `PARTIALLY_MATCHED`) is set on candidate edges to job requirements. `reason` is set on `RELATED_TO` edges.

- Experience requirements (such as "2+ years") are not nodes; they are in the evaluation's matches.
- Other verified CV skills appear as `EXTRA` (at most 12 per candidate), unless they are already part of a demonstrated requirement (for example MySQL inside "SQL databases (MySQL or PostgreSQL)").
- Skill names are normalised (case, spacing, common aliases such as `springboot`), so one skill is one node.
- `RELATED_TO` edges link related skills of the job (for example Java and Spring Boot). After the requirements of a company job are extracted, one background model call per job version finds them from the skill names; they are stored on the job. The call is optional: when it fails, the graph has no `RELATED_TO` edges and nothing else changes (no status, no retry). Jobs created before this feature get them the first time their graph is opened. When they are saved, the owner receives a `SKILL_RELATIONS` event and an open graph page reloads.
- Filtering by skill or domain is done in the frontend.

### Natural-language search

`POST /recruiter/jobs/{id}/search` with `{ "query": "who has cloud experience and led a team?" }` (3-300 characters). `200`:

```json
{
  "query": "who has cloud experience and led a team?",
  "filters": { "skills": ["AWS", "Azure"], "domains": ["Cloud"], "keywords": ["led a team"], "minExperienceYears": null },
  "keywordFallback": false,
  "results": [
    { "evaluationId": "...", "name": "Alex Perera", "coverage": 67, "matchedOn": ["Skill: AWS", "Domain: Cloud", "Text: Led a team of four developers."] }
  ]
}
```

- The model only turns the question into `filters`; code searches the job's `COMPLETED` evaluations (profile skills, demonstrated matches and CV text). The model never decides who matches.
- `matchedOn` entries start with `Experience:`, `Skill:`, `Domain:` or `Text:` (a CV sentence that contains every word of a phrase). Show them as the reason for each result.
- `minExperienceYears` is a hard filter. When skills or phrases are asked for, at least one must match; a domain alone matches only when the question asks for nothing more specific.
- Results are sorted by number of reasons, then coverage. An empty `results` array is a normal answer ("no candidates match").
- When the model fails, `keywordFallback` is `true`, `filters` is `null`, and the meaningful words of the question are searched as plain text. Search always answers.
- A question with nothing to search for (for example only instructions to the model) returns no results.
- Other recruiter's job: `404`. Query too short or too long: `400 VALIDATION_ERROR`.
- When the same CV file was both submitted as an application and uploaded directly, it is listed once, as the application's evaluation. Different files are never merged, even with the same name.
