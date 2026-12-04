-- DevFlow schema v1.1
-- Decisions: issues are tasks with type = 'BUG'; roles are global (ADMIN/USER) + per project (MANAGER/MEMBER);
-- single assignee; fractional `position` for Kanban ordering; `version` for optimistic locking.

CREATE EXTENSION IF NOT EXISTS pg_trgm;   -- similarity() for duplicate detection

-- ---------------------------------------------------------------- users
CREATE TABLE users (
    id             BIGSERIAL PRIMARY KEY,
    username       VARCHAR(30)  NOT NULL,
    email          VARCHAR(254) NOT NULL,
    password_hash  VARCHAR(100) NOT NULL,
    full_name      VARCHAR(100) NOT NULL,
    global_role    VARCHAR(10)  NOT NULL DEFAULT 'USER'   CHECK (global_role IN ('ADMIN', 'USER')),
    status         VARCHAR(10)  NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED')),
    token_version  INT          NOT NULL DEFAULT 0,       -- bump to invalidate every access token of this user
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_users_username ON users (lower(username));
CREATE UNIQUE INDEX ux_users_email    ON users (lower(email));

-- ---------------------------------------------------------------- refresh tokens (stored hashed, rotated)
CREATE TABLE refresh_tokens (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash  VARCHAR(64)    NOT NULL UNIQUE,              -- SHA-256 hex; the raw token is never stored
    expires_at  TIMESTAMPTZ NOT NULL,
    revoked_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_refresh_tokens_user ON refresh_tokens (user_id);

-- ---------------------------------------------------------------- projects
CREATE TABLE projects (
    id           BIGSERIAL PRIMARY KEY,
    name         VARCHAR(120) NOT NULL,
    description  VARCHAR(2000),
    status       VARCHAR(20)  NOT NULL DEFAULT 'PLANNING'
                 CHECK (status IN ('PLANNING', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED')),
    start_date   DATE,
    end_date     DATE,
    archived     BOOLEAN      NOT NULL DEFAULT FALSE,
    created_by   BIGINT       REFERENCES users (id) ON DELETE SET NULL,
    version      BIGINT       NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_projects_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

CREATE TABLE project_members (
    id            BIGSERIAL PRIMARY KEY,
    project_id    BIGINT      NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    user_id       BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    project_role  VARCHAR(10) NOT NULL CHECK (project_role IN ('MANAGER', 'MEMBER')),
    joined_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ux_project_members UNIQUE (project_id, user_id)   -- prevents duplicate memberships
);
CREATE INDEX ix_project_members_user ON project_members (user_id);

CREATE TABLE labels (
    id          BIGSERIAL PRIMARY KEY,
    project_id  BIGINT      NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    name        VARCHAR(30) NOT NULL,
    color       VARCHAR(7)     NOT NULL DEFAULT '#64748b' CHECK (color ~ '^#[0-9a-fA-F]{6}$'),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_labels_project_name ON labels (project_id, lower(name));

-- ---------------------------------------------------------------- tasks (and issues: type = 'BUG')
CREATE TABLE tasks (
    id                  BIGSERIAL PRIMARY KEY,
    project_id          BIGINT       NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    type                VARCHAR(10)  NOT NULL DEFAULT 'TASK' CHECK (type IN ('TASK', 'BUG')),
    title               VARCHAR(200) NOT NULL,
    description         TEXT,
    status              VARCHAR(20)  NOT NULL DEFAULT 'TODO'
                        CHECK (status IN ('TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE')),
    priority            VARCHAR(10)  NOT NULL DEFAULT 'MEDIUM'
                        CHECK (priority IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
    severity            VARCHAR(10)  CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
    reproduction_steps  TEXT,
    environment         VARCHAR(500),
    assignee_id         BIGINT       REFERENCES users (id) ON DELETE SET NULL,
    reporter_id         BIGINT       REFERENCES users (id) ON DELETE SET NULL,
    due_date            DATE,
    position            DOUBLE PRECISION NOT NULL DEFAULT 0,
    version             BIGINT       NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_tasks_bug_fields CHECK (type = 'BUG' OR (severity IS NULL AND reproduction_steps IS NULL))
);
CREATE INDEX ix_tasks_board      ON tasks (project_id, status, position);
CREATE INDEX ix_tasks_assignee   ON tasks (assignee_id, status);
CREATE INDEX ix_tasks_due        ON tasks (project_id, due_date) WHERE status <> 'DONE';
CREATE INDEX ix_tasks_title_trgm ON tasks USING gin (title gin_trgm_ops);

CREATE TABLE task_labels (
    task_id   BIGINT NOT NULL REFERENCES tasks (id)  ON DELETE CASCADE,
    label_id  BIGINT NOT NULL REFERENCES labels (id) ON DELETE CASCADE,
    PRIMARY KEY (task_id, label_id)
);
CREATE INDEX ix_task_labels_label ON task_labels (label_id);

-- ---------------------------------------------------------------- comments
CREATE TABLE comments (
    id          BIGSERIAL PRIMARY KEY,
    task_id     BIGINT        NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
    author_id   BIGINT        REFERENCES users (id) ON DELETE SET NULL,
    body        VARCHAR(5000) NOT NULL,
    edited      BOOLEAN       NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX ix_comments_task ON comments (task_id, created_at);

-- ---------------------------------------------------------------- activity log (append-only)
CREATE TABLE activity_logs (
    id          BIGSERIAL PRIMARY KEY,
    project_id  BIGINT       REFERENCES projects (id) ON DELETE CASCADE,
    task_id     BIGINT       REFERENCES tasks (id) ON DELETE SET NULL,
    task_title  VARCHAR(200),                       -- snapshot so history survives task deletion
    actor_id    BIGINT       REFERENCES users (id) ON DELETE SET NULL,
    action      VARCHAR(40)  NOT NULL,
    field       VARCHAR(40),
    old_value   VARCHAR(500),
    new_value   VARCHAR(500),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_activity_project ON activity_logs (project_id, created_at DESC);
CREATE INDEX ix_activity_task    ON activity_logs (task_id, created_at);
CREATE INDEX ix_activity_created ON activity_logs (created_at DESC);

-- ---------------------------------------------------------------- AI analysis (suggestions kept apart from approved values)
CREATE TABLE ai_analysis (
    id                   BIGSERIAL PRIMARY KEY,
    task_id              BIGINT       NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
    status               VARCHAR(20)  NOT NULL DEFAULT 'PENDING_REVIEW'
                         CHECK (status IN ('PENDING_REVIEW', 'APPROVED', 'PARTIALLY_APPROVED', 'REJECTED')),
    summary              VARCHAR(200),
    suggested_severity   VARCHAR(10)  CHECK (suggested_severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
    suggested_priority   VARCHAR(10)  CHECK (suggested_priority IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
    suggested_labels     JSONB        NOT NULL DEFAULT '[]',
    suggestions          JSONB        NOT NULL DEFAULT '[]',
    missing_information  JSONB        NOT NULL DEFAULT '[]',
    accepted_fields      JSONB        NOT NULL DEFAULT '[]',
    model                VARCHAR(100),
    input_hash           VARCHAR(64)     NOT NULL,     -- SHA-256 of the analysed text, used as cache key
    injection_suspected  BOOLEAN      NOT NULL DEFAULT FALSE,
    latency_ms           INT,
    requested_by         BIGINT       REFERENCES users (id) ON DELETE SET NULL,
    reviewed_by          BIGINT       REFERENCES users (id) ON DELETE SET NULL,
    reviewed_at          TIMESTAMPTZ,
    review_note          VARCHAR(500),
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_ai_analysis_task ON ai_analysis (task_id, id DESC);
CREATE INDEX ix_ai_analysis_created ON ai_analysis (created_at);
