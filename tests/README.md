# Tests

| Layer | Where | Run |
|---|---|---|
| Backend unit (JUnit 5 + Mockito) | `backend/src/test/java/**/*Test.java` | `mvn -f backend/pom.xml test` |
| Backend integration (Testcontainers + real PostgreSQL) | `backend/src/test/java/**/*IT.java` | `mvn -f backend/pom.xml verify` (needs Docker) |
| AI service (pytest, LLM mocked with respx) | `ai-service/tests` | `cd ai-service && pytest` |
| AI quality evaluation | `ai-service/eval` | `cd ai-service && python -m eval.run_eval` |
| Frontend (Vitest + Testing Library) | `frontend/src/**/*.test.*` | `cd frontend && npm test -- --run` |
| Manual API walkthrough | `tests/postman/devflow.postman_collection.json` | import into Postman, run in order |

What the backend integration test proves end to end: unauthenticated requests get 401, users cannot
mass-assign `globalRole`, non-admins get 403 on `/api/admin/**`, outsiders get 404 on another user's
project, board, task, comments and AI endpoints, Kanban moves reorder correctly, stale versions get 409,
and replaying a rotated refresh token revokes every session.
