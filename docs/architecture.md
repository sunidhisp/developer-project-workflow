# DevFlow architecture

## Components

```mermaid
flowchart LR
    U[User / browser] -->|HTTPS + Bearer JWT| FE[React SPA<br/>nginx]
    FE -->|REST /api| BE[Spring Boot API<br/>auth, RBAC, business rules]
    BE -->|JPA / Flyway| DB[(PostgreSQL)]
    BE -->|POST /analyze<br/>X-Internal-Api-Key| AI[FastAPI AI service]
    AI -->|chat completions, JSON mode| LLM[Groq LLM API]
```

| Component | Responsibility | Never does |
|---|---|---|
| React SPA | UI, optimistic Kanban, renders AI suggestions for review | decide permissions (only hides controls) |
| Spring Boot | the single authority: authentication, project-level authorization, validation, transactions, audit log, rate limits, AI caching | trust the client or the AI's output |
| FastAPI AI service | prompt construction, LLM call, output validation, injection heuristics | touch the database, hold user identity, take actions |
| PostgreSQL | data, constraints (unique memberships, enum CHECKs, bug-only fields) | — |

## v1.1 design decisions (frozen)

1. **Issues are tasks** with `type = BUG` and three bug-only fields (`severity`, `reproductionSteps`, `environment`). One board, one comment system, one activity log. A DB `CHECK` stops plain tasks from carrying bug fields.
2. **Two levels of roles.** Global: `ADMIN` / `USER` (on `users`). Per project: `MANAGER` / `MEMBER` (on `project_members`). Whoever creates a project manages it. All checks live in `ProjectAccessService`.
3. **Single assignee**, and it must be a project member.
4. **Kanban ordering** uses a fractional `position` (double). A drop takes the midpoint of its neighbours, so one row is written; the column is renumbered only when gaps fall below 1e-6.
5. **Optimistic locking** with JPA `@Version` on tasks and projects. The client sends the version it loaded; a mismatch returns 409 and the UI reloads.
6. **Partial approval of AI suggestions.** A manager accepts severity, priority and labels independently. Suggestions are stored in `ai_analysis`, never written to the task until approved.
7. **Refresh tokens: yes**, rotating, stored as SHA-256 hashes, with reuse detection (replaying a used token revokes every session of that user).
8. **Members are added directly** by username (no email service). **Projects are archived** (read-only); only admins can hard-delete.
9. **Activity history is core**, written by `ActivityService` with `Propagation.MANDATORY` so it is always in the same transaction as the change.

## Request flow: AI analysis

```mermaid
sequenceDiagram
    participant FE as React
    participant BE as Spring Boot
    participant DB as PostgreSQL
    participant AI as FastAPI
    participant LLM as Groq
    FE->>BE: POST /api/issues/12/analyze (JWT)
    BE->>DB: tx 1: load task, check membership, hash input
    alt same input already analysed
        BE-->>FE: cached AnalysisDto (no LLM cost)
    else
        BE->>BE: rate limit (5/user/min)
        BE->>AI: POST /analyze (internal key, 25 s timeout)
        AI->>LLM: system prompt + issue wrapped as untrusted data
        LLM-->>AI: JSON
        AI->>AI: schema-validate, retry once, flag injection
        AI-->>BE: suggestions
        BE->>BE: re-validate enums / labels / lengths
        BE->>DB: tx 2: save ai_analysis + activity row
        BE-->>FE: AnalysisDto (PENDING_REVIEW)
    end
    FE->>BE: POST /approve-analysis {acceptSeverity, acceptPriority, acceptedLabels}
    BE->>DB: manager check, apply accepted fields, log each change
```

The LLM call runs **between** two short transactions so a slow model never holds a DB connection.
If the AI service is down or returns garbage, the backend answers 503 and the UI tells the user to set
values manually — the rest of the app is unaffected.

## AI safety model

The model has **no tools** and its output is a fixed JSON shape. The worst a prompt injection in a bug
report can do is produce odd *suggestions*, which:

- must pass enum/length/regex validation twice (AI service, then backend),
- are shown visually as unapplied suggestions,
- change nothing until a project manager approves specific fields,
- can only add labels the AI suggested, inside the same project.

`injection_suspected` is recorded and logged (hash only, never the text) for monitoring.

## Evaluation

`ai-service/eval/` holds 30 hand-labelled bug reports. `python -m eval.run_eval` reports severity and
priority accuracy, label precision/recall/F1 and the injection-flag rate. The committed numbers are a
mock baseline; run with `LLM_PROVIDER=groq` for real results and paste them into the README.

## Scaling notes (honest limits)

- Rate limiting is in-memory: correct for one backend instance; move to Redis for several.
- JWT secret is symmetric (HS256); fine for one issuer, switch to RS256 if other services verify tokens.
- Board loads a whole project at once; paginate columns if a project grows beyond a few thousand cards.
