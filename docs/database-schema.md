# Database schema

Managed by Flyway. Source of truth: [`database/migrations`](../database/migrations).
Hibernate runs with `ddl-auto=validate`, so the app refuses to start if entities and schema drift apart.

```mermaid
erDiagram
    users ||--o{ refresh_tokens : has
    users ||--o{ project_members : "belongs to"
    projects ||--o{ project_members : has
    projects ||--o{ labels : defines
    projects ||--o{ tasks : contains
    users ||--o{ tasks : "assignee / reporter"
    tasks ||--o{ task_labels : tagged
    labels ||--o{ task_labels : tags
    tasks ||--o{ comments : has
    users ||--o{ comments : writes
    projects ||--o{ activity_logs : records
    tasks ||--o{ activity_logs : about
    tasks ||--o{ ai_analysis : analysed

    users {
        bigint id PK
        varchar username UK "case-insensitive"
        varchar email UK "case-insensitive"
        varchar password_hash "BCrypt cost 12"
        varchar global_role "ADMIN | USER"
        varchar status "ACTIVE | SUSPENDED"
        int token_version "bump = revoke access tokens"
    }
    refresh_tokens {
        bigint id PK
        bigint user_id FK
        varchar token_hash UK "SHA-256"
        timestamptz expires_at
        timestamptz revoked_at
    }
    projects {
        bigint id PK
        varchar name
        varchar status
        date start_date
        date end_date "CHECK >= start_date"
        boolean archived
        bigint version "optimistic lock"
    }
    project_members {
        bigint id PK
        bigint project_id FK
        bigint user_id FK
        varchar project_role "MANAGER | MEMBER"
    }
    labels {
        bigint id PK
        bigint project_id FK
        varchar name "unique per project"
        varchar color "#rrggbb"
    }
    tasks {
        bigint id PK
        bigint project_id FK
        varchar type "TASK | BUG"
        varchar title
        text description
        varchar status
        varchar priority
        varchar severity "BUG only"
        text reproduction_steps "BUG only"
        bigint assignee_id FK
        bigint reporter_id FK
        date due_date
        double position "Kanban rank"
        bigint version "optimistic lock"
    }
    task_labels {
        bigint task_id PK
        bigint label_id PK
    }
    comments {
        bigint id PK
        bigint task_id FK
        bigint author_id FK
        varchar body "max 5000"
        boolean edited
    }
    activity_logs {
        bigint id PK
        bigint project_id FK
        bigint task_id FK "SET NULL on delete"
        varchar task_title "snapshot"
        bigint actor_id FK
        varchar action
        varchar field
        varchar old_value
        varchar new_value
    }
    ai_analysis {
        bigint id PK
        bigint task_id FK
        varchar status
        varchar suggested_severity
        varchar suggested_priority
        jsonb suggested_labels
        jsonb suggestions
        jsonb missing_information
        jsonb accepted_fields
        varchar input_hash "cache key"
        boolean injection_suspected
    }
```

## Integrity rules enforced by the database

| Rule | How |
|---|---|
| No duplicate memberships | `UNIQUE (project_id, user_id)` |
| Unique usernames/emails ignoring case | unique indexes on `lower(...)` |
| Enums can't hold junk | `CHECK (... IN (...))` on every enum column |
| Plain tasks have no severity/repro steps | `ck_tasks_bug_fields` |
| End date not before start date | `ck_projects_dates` |
| Deleting a project removes its data | `ON DELETE CASCADE` |
| History survives task deletion | `activity_logs.task_id ON DELETE SET NULL` + `task_title` snapshot |

## Indexes

Board `(project_id, status, position)`, assignee `(assignee_id, status)`, overdue partial index
`(project_id, due_date) WHERE status <> 'DONE'`, trigram GIN on `tasks.title` for duplicate detection,
activity `(project_id, created_at DESC)`.
