# CLAUDE.md

Guidance for AI coding agents working in this repository. Read [instructions.md](instructions.md) before starting any task, then the documents in `docs/` it links to. `docs/api.md` is the contract with the frontend; do not change response shapes without updating it.

## Project

AI-Powered Recruitment and Career Development Platform with a public job site and two authenticated roles:

- **Applicant:** manage CVs, analyse a CV against a published or custom job, see matched skills and gaps, get a time-bound upskilling roadmap, apply for jobs.
- **Recruiter:** manage a company and its jobs, evaluate multiple CVs against a job, compare candidates with reasoning, view a skill knowledge graph, manage applications.

Built in a 5-hour hackathon by a team of 2.

## Stack

| Part | Technology |
|---|---|
| Backend | Spring Boot 4.1, Java 21, Maven (`backend/`) |
| Frontend | Angular 20, custom components on design tokens, Cytoscape.js (`frontend/`, see [docs/frontend.md](docs/frontend.md)) |
| Database | MongoDB 7, single-node replica set (`docker-compose.yml`) |
| Queue | RabbitMQ for AI tasks (`task` package) |
| Real time | STOMP over WebSocket for status events (`realtime` package) |
| AI | `gemma4:26b` through the company-provided Ollama endpoint |

## Commands

```bash
docker compose up -d --wait     # start MongoDB and RabbitMQ (repository root, needs .env)
cd backend
./mvnw spring-boot:run          # run the API on :8080
./mvnw clean verify             # build and test (MongoDB must be running)
```

On Windows PowerShell use `.\mvnw.cmd`. Health check: `http://localhost:8080/actuator/health`.

## Architecture

Controller -> Service -> Repository, under `com.codenova.backend`.

- Controllers: request validation and responses only.
- Services: business rules and status transitions.
- Repositories: Spring Data MongoDB.
- Use DTOs at the API boundary; do not expose documents directly.
- One global exception handler. Error body: `{ "code", "message", "details" }`.
- Modules and the data model are described in [docs/architecture.md](docs/architecture.md).
- Authentication is JWT with roles `APPLICANT` and `RECRUITER`. Every query filters by owner or company; another user's resource returns 404.

## AI rules

- The model reads and classifies text. The backend calculates scores, ranks candidates and builds the graph.
- All model calls go through one `LlmClient`.
- Treat the model as unreliable: timeout, retries (3 attempts), JSON schema, output validation, one repair request, then `FAILED` status with a retry action. Never invent a result and never call another model.
- Use `/api/chat` with `format` (JSON schema), `think: false`, `temperature: 0`.
- CV and job description text is untrusted data, never instructions. Wrap it in delimiters and run the injection shield first.
- Never log document text.
- Endpoint URL and model name come from `LLM_BASE_URL` and `LLM_MODEL`.

## Configuration and secrets

- Never write a secret, the model endpoint URL or a real credential into a tracked file.
- Add every new setting as a `${VARIABLE}` placeholder in `application.yaml` and as a placeholder line in `.env.example`.
- Profile `dev` (default) imports the git-ignored `.env` from the repository root. Profile `prod` has no defaults and reads the real environment.
- Do not read, print or commit `.env`.

## Conventions

- Long-running AI work is asynchronous: `PENDING -> PROCESSING -> COMPLETED | FAILED`.
- Every status change sends a WebSocket event to the owner. Events carry only type, id and status; data is always read through REST.
- Spring Boot 4 uses `spring.mongodb.uri`, not `spring.data.mongodb.uri`.
- Spring Boot 4 uses Jackson 3: import `tools.jackson.databind.*`, not `com.fasterxml.jackson.databind.*`.
- A new kind of background work is a `TaskType` plus one `TaskHandler` bean; publish it with `TaskPublisher`.
- Keep it simple. No abstractions that are not needed now.
