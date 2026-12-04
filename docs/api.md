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

`resourceType`: `CV`, `JOB_REQUIREMENTS`, `ANALYSIS`, `ROADMAP`, `EVALUATION`, `COMPARISON`, `APPLICATION` (status changed by a recruiter), `PING` (development AI test). `jobId` is set for evaluations, comparisons and job requirements.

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
| PUT | `/me` | `{ name, title, phone, links[] }` | `200 user` |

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
| GET | `/public/jobs` | Query: `q`, `companyId`, `category`, `location`, `employmentType`, `page`, `size`. Published jobs, newest first |
| GET | `/public/jobs/{id}` | Job details with `company` |
| GET | `/public/companies` | Companies with `openJobs` count |
| GET | `/public/companies/{id}` | Company with its published jobs |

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
| DELETE | `/cvs/{id}` | Deletes the CV, its analyses and roadmaps. `204` |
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
  "cvSuggestions": [ ],
  "outdated": false
}
```

For the side-by-side view: What You Have = `MATCHED`; Partial = `PARTIALLY_MATCHED`; What You Haven't Demonstrated = `NOT_DEMONSTRATED` and `UNVERIFIABLE`.

### Roadmaps

| Method | Path | Notes |
|---|---|---|
| POST | `/analyses/{id}/roadmaps` | `{ "weeks": 12, "hoursPerWeek": 8 }` (`weeks` 1-52, `hoursPerWeek` optional). Analysis must be completed, else `409 NOT_READY`. `202 Roadmap` |
| GET | `/roadmaps` | Own roadmaps, newest first, paginated |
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
      "requirementIds": ["R4"], "topics": ["Images and containers", "Docker Compose"],
      "prerequisites": ["Basic Linux commands"],
      "exercises": ["Containerise an existing API"],
      "outcomes": ["Can write a Dockerfile for a Java service"],
      "checkpoint": "Run the API and its database with one compose command"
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

### Applications

| Method | Path | Notes |
|---|---|---|
| POST | `/applications` | `{ jobId, cvId }`. Job must be published; CV must be completed. `201 Application`; `409 ALREADY_APPLIED` |
| GET | `/applications` | Own applications |

**Application:** `{ id, status, appliedAt, updatedAt, job: { id, title, companyName }, cv: { id, fileName } }`

`status`: `SUBMITTED`, `UNDER_REVIEW`, `SHORTLISTED`, `REJECTED`, `ACCEPTED`.

## Recruiter (role RECRUITER)

### Company

| Method | Path | Notes |
|---|---|---|
| GET | `/recruiter/company` | `404` until created |
| PUT | `/recruiter/company` | Creates or updates. `{ name, logoUrl, description, industry, website, location, contactEmail }` |

### Jobs

A company profile is required first (`409 INVALID_STATE`).

| Method | Path | Notes |
|---|---|---|
| POST | `/recruiter/jobs` | Job fields. Created as `DRAFT`; requirement extraction starts. `201 Job` |
| GET | `/recruiter/jobs` | Own company's jobs with `applicationCount` and `candidateCount` |
| GET | `/recruiter/jobs/{id}` | |
| PUT | `/recruiter/jobs/{id}` | A change to the text re-extracts requirements and marks evaluations `outdated` |
| POST | `/recruiter/jobs/{id}/publish` | |
| POST | `/recruiter/jobs/{id}/close` | |
| POST | `/recruiter/jobs/{id}/requirements/retry` | `202` |

A draft job that is never published works as a custom job description for direct CV evaluation.

### Candidates and evaluations

| Method | Path | Notes |
|---|---|---|
| POST | `/recruiter/jobs/{id}/candidates` | `multipart/form-data`, field `files` (1-10 files). `202 { "accepted": [Evaluation], "rejected": [ { "fileName", "code", "message" } ] }` |
| GET | `/recruiter/jobs/{id}/evaluations` | All candidates for the job: applications and direct uploads |
| GET | `/recruiter/evaluations/{id}` | |
| GET | `/recruiter/evaluations/{id}/cv` | Original CV file |
| POST | `/recruiter/evaluations/{id}/retry` | `202` |
| DELETE | `/recruiter/evaluations/{id}` | Direct uploads only. `204` |

**Evaluation**

```json
{
  "id": "...", "jobId": "...", "status": "COMPLETED", "error": null,
  "source": "DIRECT_UPLOAD", "applicationId": null,
  "candidateName": "Alex Perera", "fileName": "alex-cv.pdf",
  "profile": { },
  "score": { },
  "matches": [ ],
  "strengths": [ ],
  "pointsToVerify": [ "Spring Boot depth: only one project mentions it" ],
  "interviewQuestions": [ ],
  "securityFlags": [ ], "timelineFlags": [ ],
  "outdated": false
}
```

`source`: `APPLICATION`, `DIRECT_UPLOAD`.

### Applications

| Method | Path | Notes |
|---|---|---|
| GET | `/recruiter/jobs/{id}/applications` | `[ { id, status, appliedAt, applicant: { name, email, title }, evaluationId, coverage } ]` |
| PATCH | `/recruiter/applications/{id}/status` | `{ "status": "SHORTLISTED" }` |

### Comparison

| Method | Path | Notes |
|---|---|---|
| POST | `/recruiter/jobs/{id}/comparisons` | `{ "evaluationIds": ["...", "..."] }` (2-5 completed evaluations). `202 Comparison` |
| GET | `/recruiter/comparisons/{id}` | |
| POST | `/recruiter/comparisons/{id}/retry` | `202` |

The matrix and ranking are built by code and are present at once. `status` covers only the AI explanation.

```json
{
  "id": "...", "jobId": "...", "status": "COMPLETED",
  "requirements": [ ],
  "candidates": [ { "evaluationId": "...", "name": "Alex Perera", "coverage": 67, "rank": 1 } ],
  "matrix": [
    { "requirementId": "R1", "cells": [ { "evaluationId": "...", "status": "MATCHED", "evidence": "..." } ] }
  ],
  "recommendation": { "evaluationId": "...", "name": "Alex Perera", "reasoning": "Covers all required backend skills with evidence..." },
  "summary": "...", "similarities": [ ], "differences": [ ], "tradeOffs": [ ], "pointsToVerify": [ ],
  "notice": "Advisory only. Coverage reflects CV evidence, not ability. The hiring decision stays with the recruiter."
}
```

### Knowledge graph

`GET /recruiter/jobs/{id}/graph?evaluationIds=a,b` (all completed evaluations when omitted).

```json
{
  "nodes": [
    { "id": "job:J1", "type": "JOB", "label": "Backend Engineer" },
    { "id": "cand:E1", "type": "CANDIDATE", "label": "Alex Perera", "coverage": 67 },
    { "id": "skill:spring boot", "type": "SKILL", "label": "Spring Boot", "coverage": "COVERED", "demonstratedBy": 2 },
    { "id": "domain:backend development", "type": "DOMAIN", "label": "Backend Development" },
    { "id": "qual:bsc software engineering", "type": "QUALIFICATION", "label": "BSc Software Engineering" }
  ],
  "edges": [
    { "id": "e1", "source": "job:J1", "target": "skill:spring boot", "type": "REQUIRES_SKILL" },
    { "id": "e2", "source": "cand:E1", "target": "skill:spring boot", "type": "HAS_DEMONSTRATED_SKILL", "evidence": "..." },
    { "id": "e3", "source": "skill:spring boot", "target": "domain:backend development", "type": "BELONGS_TO_DOMAIN" }
  ]
}
```

Node `type`: `JOB`, `CANDIDATE`, `SKILL`, `DOMAIN`, `QUALIFICATION`. Skill `coverage`: `COVERED` (required and demonstrated), `MISSING` (required, nobody demonstrates it), `EXTRA` (demonstrated, not required).

Edge `type`: `REQUIRES_SKILL`, `PREFERS_SKILL`, `HAS_DEMONSTRATED_SKILL`, `BELONGS_TO_DOMAIN`, `RELATED_TO`, `HAS_QUALIFICATION`, `REQUIRES_QUALIFICATION`.

### Natural-language search (optional)

`POST /recruiter/jobs/{id}/search` with `{ "query": "who has cloud experience and led a team?" }`

```json
{
  "filters": { "skills": ["AWS", "Azure"], "domains": ["Cloud"], "keywords": ["led a team", "team lead"], "minExperienceYears": null },
  "results": [ { "evaluationId": "...", "name": "Alex Perera", "coverage": 67, "matchedOn": ["Skill: AWS", "Experience: led a team of 4"] } ]
}
```

If the model fails, `filters` is `null` and the query runs as a plain keyword search.
