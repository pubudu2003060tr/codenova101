# codenova101

AI-Powered Recruitment and Career Gap Analysis Platform.

## Structure

| Path | Content |
|---|---|
| `backend/` | Spring Boot 4.1 (Java 21) REST API |
| `frontend/` | Angular 20 web application |
| `docs/` | Requirements, plan, API contract, architecture |
| `docker-compose.yml` | MongoDB 7 (single-node replica set) |

## Prerequisites

- JDK 21
- Docker Desktop

## Run locally

Create your local configuration from the repository root (then fill in the values):

```bash
cp .env.example .env
```

Start MongoDB and RabbitMQ:

```bash
docker compose up -d --wait
```

Start the backend:

```bash
cd backend
./mvnw spring-boot:run
```

On Windows PowerShell use `.\mvnw.cmd spring-boot:run`.

Check the application and database connection at <http://localhost:8080/actuator/health>.

## Configuration

All settings are environment variables; `.env.example` lists them. No secret is stored in this repository.

| Environment | Profile | Source of values |
|---|---|---|
| Local | `dev` (default) | Git-ignored `.env` in the repository root |
| Production | `prod` | Variables provided by the platform; no defaults |

See [docs/architecture.md](docs/architecture.md) for details.
