# Instructions

## Priorities

1. An unbreakable main flow.
2. Consistent backend logic.
3. Architecture clarity over visual styling.

Handle scenarios that happen often. Handle a rare one only if it can corrupt data and the fix is cheap. Skip the rest.

## Documents

Read these before starting a task. The scope in [docs/features.md](docs/features.md) is approved; do not add or remove features without updating it.

| Document | Content |
|---|---|
| [docs/requirements.md](docs/requirements.md) | Full requirements with priorities and acceptance workflows |
| [docs/features.md](docs/features.md) | Feature list, unique features and choices to approve |
| [docs/plan.md](docs/plan.md) | Phases for backend and frontend |
| [docs/api.md](docs/api.md) | API contract between backend and frontend |
| [docs/frontend.md](docs/frontend.md) | Angular structure, routes, shared components and screens |
| [docs/architecture.md](docs/architecture.md) | System, AI pipeline, data model, reliability and security |

## Phases

| Phase | Goal | Status |
|---|---|---|
| 0 | Approve scope and API contract | Done |
| 1 | Foundation: auth, AI client, queue, Angular shell | Done |
| 2 | Applicant flow: CV, gap analysis, roadmap | Backend done; frontend in progress |
| 3 | Recruiter flow: jobs, multi-CV evaluation, comparison, graph | Backend done; frontend not started |
| 4 | Recruitment platform: public site, applications | Backend done; frontend not started |
| 5 | Approved extras: search, email, interview questions, CV suggestions | Backend done; frontend not started |
| 6 | Hardening, README, delivery | Not started |

Update the status when a phase is merged into `dev`.

## Mandatory challenge features

- [ ] Applicant and recruiter workspaces
- [ ] CV and job description ingestion
- [ ] Side-by-side gap analysis
- [ ] Upskilling roadmap for a user-chosen timeframe
- [ ] Skill knowledge graph
- [ ] Multi-CV evaluation with a recommendation and reasoning
- [ ] Retries, output validation and graceful failure for model calls
- [ ] README with setup and architecture / AI flow
- [ ] Commits from both team members

## Working rules

- The API contract in `docs/api.md` is the agreement between both developers. Announce any change to it.
- Backend code stays in `backend/`, frontend code in `frontend/`.
- Check ownership in every endpoint from the start; do not postpone it.
- Finish one complete flow before starting the next.
- Each developer commits their own work under their own account.

## Guardrails

- All AI features use `gemma4:26b`.
- This repository is public: no API keys, endpoint secrets or real CVs.
- Configuration comes from environment variables. Copy `.env.example` to `.env` for local work; never commit `.env`.

## Git workflow

Branches: `main` (stable), `dev` (integration), `feature/<name>` (one per task, for example `feature/be-foundation`).

1. Start from the latest `dev`:
   ```bash
   git switch dev
   git pull
   git switch -c feature/<name>
   ```
2. Commit small changes. Build and test before pushing.
3. Push the feature branch:
   ```bash
   git push -u origin feature/<name>
   ```
4. Merge into `dev` and push:
   ```bash
   git switch dev
   git pull
   git merge --no-ff feature/<name>
   git push origin dev
   ```

Never push directly to `main` and never force-push. Merge `dev` into `main` only when the team decides.

## Scope decisions

- Accepted CV files: PDF and TXT, up to 5 MB. No OCR, no DOCX.
- Authentication is in scope: JWT with Applicant and Recruiter roles.
- One recruiter owns one company.
- Approved infrastructure: MongoDB, RabbitMQ for AI tasks, WebSocket status updates, email as an optional phase 5 item.
- Full list: section E of [docs/features.md](docs/features.md).
