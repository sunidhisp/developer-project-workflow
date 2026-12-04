# Development Flow: AI-assisted project & issue management

A full-stack platform where software teams plan projects, run a Kanban board and report bugs, with **AI triage suggestions** that a project manager approves field by field.

## Contents

[Tech stack](#tech-stack) · [Highlights](#highlights) · [Quick start](#quick-start) · [Notes](#notes)

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Tailwind, dnd-kit |
| Backend | Java 21, Spring Boot 3.4, Spring Security, JPA, Flyway |
| AI service | Python 3.12, FastAPI, Groq (GPT-OSS 120B) |
| Database | PostgreSQL 16 |
| DevOps | Docker, GitHub Actions |

## Highlights

- **Human-in-the-loop AI.** Suggests summary, severity, priority, labels, troubleshooting steps and missing information. Managers approve each field.
- **Two-level RBAC.** Global admin/user roles plus per-project manager/member roles.
- **Secure authentication.** BCrypt, short-lived JWTs, rotating refresh tokens and rate-limited login.
- **Kanban board.** Drag and drop with optimistic updates and conflict protection.
- **Audit trail and duplicate detection.** Logs key changes and flags likely duplicate bugs.
- **Graceful AI failure.** The rest of the app keeps working if the AI service is down.

## Quick start

```bash
cp .env.example .env
# fill DB_PASSWORD, JWT_SECRET, AI_INTERNAL_API_KEY, ADMIN_PASSWORD
docker compose up --build
```

Open http://localhost:5173. For real AI, set `LLM_PROVIDER=groq` and `GROQ_API_KEY` in `.env`; `mock` works offline.

Run tests:

```bash
mvn -f backend/pom.xml verify
(cd ai-service && pip install -r requirements-dev.txt && pytest)
(cd frontend && npm install && npm test -- --run)
```

## Notes

- AI quality is assessed on 30 hand-labelled bug reports; see [results](ai-service/eval/RESULTS.md).
- More detail: [architecture](docs/architecture.md), [database](docs/database-schema.md), [API](docs/api-documentation.md), [security audit](docs/security-audit.md).
- Not yet included: notifications, real-time collaboration, file attachments, email verification, password reset and MFA.

## Author

Sunidhi S P
