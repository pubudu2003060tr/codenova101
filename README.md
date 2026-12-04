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

Start MongoDB from the repository root:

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

| Variable | Default |
|---|---|
| `MONGODB_URI` | `mongodb://localhost:27017/codenova?directConnection=true` |
| `SERVER_PORT` | `8080` |
