# Instructions

## Priorities

1. An unbreakable main flow.
2. Consistent backend logic.
3. Architecture clarity over visual styling.

Handle scenarios that happen often. Handle a rare one only if it can corrupt data and the fix is cheap. Skip the rest.

## Required capabilities

- [ ] Ingest a CV and a target job description
- [ ] Side-by-side gap analysis (matched and missing)
- [ ] Upskilling roadmap for a user-chosen timeframe
- [ ] Skill knowledge graph (candidate skills, job requirements, domains)
- [ ] Multi-CV evaluation with a recommendation and reasoning
- [ ] Retries, output validation and graceful fallback for model calls
- [ ] README with setup and architecture / AI flow
- [ ] Verified commits from both team members

## Guardrails

- All AI features use `gemma4:26b`.
- This repository is public: no API keys, endpoint secrets or real CVs.
- Configuration comes from environment variables.

## Git workflow

Branches: `main` (stable), `dev` (integration), `feature/<name>` (one per task).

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

- Accepted CV files: PDF and TXT, up to 5 MB. No OCR.
- Authentication is out of scope for now: separate dashboards per role (to be confirmed).
