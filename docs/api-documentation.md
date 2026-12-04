# DevFlow API Contract (v1.1, frozen)

The Spring Boot backend is the only public API. Interactive docs are served at
`/swagger-ui.html` (OpenAPI JSON at `/v3/api-docs`) when the backend is running.

- Base URL: `http://localhost:8080/api`
- Auth: `Authorization: Bearer <accessToken>` on every endpoint except `/api/auth/register|login|refresh`
- Content type: `application/json`
- Dates: `LocalDate` → `"2026-12-31"`; timestamps → ISO-8601 UTC `"2026-12-01T10:30:00Z"`

## Conventions

### Error body (all 4xx/5xx)

```json
{
  "timestamp": "2026-12-01T10:30:00Z",
  "status": 409,
  "error": "Conflict",
  "message": "Task was modified by someone else. Reload and try again.",
  "path": "/api/tasks/12",
  "fieldErrors": { "title": "must not be blank" }
}
```

`fieldErrors` is present only for validation failures (400).

| Status | Meaning |
|---|---|
| 400 | Validation failed / bad request |
| 401 | Missing, invalid or expired access token (`message: "Token expired"` when expired) |
| 403 | Authenticated but not allowed (wrong project role, suspended account, etc.) |
| 404 | Resource not found (also used when the user cannot see the project) |
| 409 | Conflict: duplicate membership/username/label, or optimistic-lock version mismatch |
| 429 | Rate limit exceeded (`/auth/login`, `/issues/{id}/analyze`) |
| 503 | AI service unavailable — client should fall back to manual entry |

### Page wrapper

```json
{ "content": [ ... ], "page": 0, "size": 20, "totalElements": 57, "totalPages": 3 }
```

Query params: `page` (0-based, default 0), `size` (default 20, max 100).

### Enums

| Enum | Values |
|---|---|
| GlobalRole | `ADMIN`, `USER` |
| AccountStatus | `ACTIVE`, `SUSPENDED` |
| ProjectRole | `MANAGER`, `MEMBER` |
| ProjectStatus | `PLANNING`, `IN_PROGRESS`, `ON_HOLD`, `COMPLETED` |
| TaskType | `TASK`, `BUG` |
| TaskStatus | `TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE` |
| Priority | `CRITICAL`, `HIGH`, `MEDIUM`, `LOW` |
| Severity | `CRITICAL`, `HIGH`, `MEDIUM`, `LOW` (bugs only) |
| AnalysisStatus | `PENDING_REVIEW`, `APPROVED`, `PARTIALLY_APPROVED`, `REJECTED` |

### Shared shapes

```jsonc
// UserSummary
{ "id": 3, "username": "asha", "fullName": "Asha Rao" }

// UserDto
{ "id": 3, "username": "asha", "email": "asha@example.com", "fullName": "Asha Rao",
  "globalRole": "USER", "status": "ACTIVE", "createdAt": "2026-12-01T10:30:00Z" }

// LabelDto
{ "id": 7, "name": "backend", "color": "#3b82f6" }

// MemberDto
{ "userId": 3, "username": "asha", "fullName": "Asha Rao", "projectRole": "MANAGER", "joinedAt": "..." }

// TaskDto
{
  "id": 12, "projectId": 1, "projectName": "E-Commerce Platform",
  "type": "BUG", "title": "Login page crashes", "description": "...",
  "status": "IN_PROGRESS", "priority": "CRITICAL",
  "severity": "HIGH", "reproductionSteps": "...", "environment": "Chrome 131 / macOS",
  "assignee": { "id": 4, "username": "dev_a", "fullName": "Developer A" },   // or null
  "reporter": { "id": 3, "username": "asha", "fullName": "Asha Rao" },
  "dueDate": "2026-12-20", "overdue": false,
  "position": 3000.0,
  "labels": [ { "id": 7, "name": "backend", "color": "#3b82f6" } ],
  "commentCount": 2,
  "latestAnalysisStatus": "PENDING_REVIEW",   // or null
  "version": 4,
  "createdAt": "...", "updatedAt": "..."
}

// ActivityDto
{ "id": 99, "projectId": 1, "taskId": 12, "taskTitle": "Login page crashes",
  "actor": { "id": 3, "username": "asha", "fullName": "Asha Rao" },
  "action": "PRIORITY_CHANGED", "field": "priority",
  "oldValue": "MEDIUM", "newValue": "HIGH", "createdAt": "..." }
```

Activity `action` values: `PROJECT_CREATED`, `PROJECT_UPDATED`, `PROJECT_ARCHIVED`, `PROJECT_UNARCHIVED`,
`MEMBER_ADDED`, `MEMBER_REMOVED`, `MEMBER_ROLE_CHANGED`, `TASK_CREATED`, `TASK_UPDATED`, `TASK_DELETED`,
`STATUS_CHANGED`, `ASSIGNEE_CHANGED`, `PRIORITY_CHANGED`, `SEVERITY_CHANGED`, `DUE_DATE_CHANGED`,
`LABELS_CHANGED`, `COMMENT_ADDED`, `AI_ANALYSIS_REQUESTED`, `AI_ANALYSIS_APPROVED`, `AI_ANALYSIS_REJECTED`.

---

## 1. Auth

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/api/auth/register` | `{ username, email, password, fullName }` | 201 `AuthResponse` |
| POST | `/api/auth/login` | `{ usernameOrEmail, password }` | 200 `AuthResponse` (429 after 10 attempts/min per IP) |
| POST | `/api/auth/refresh` | `{ refreshToken }` | 200 `AuthResponse` (old refresh token is revoked — rotation) |
| POST | `/api/auth/logout` | `{ refreshToken }` | 204 |

```json
// AuthResponse
{ "accessToken": "eyJ...", "refreshToken": "b3f1...", "tokenType": "Bearer",
  "expiresIn": 900, "user": { /* UserDto */ } }
```

Validation: username 3–30 chars `[a-zA-Z0-9_]`; password ≥ 8 chars with a letter and a digit;
valid email. Suspended users get 403 on login. Access token TTL 15 min, refresh token TTL 7 days.

## 2. Users

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/users/me` | – | `UserDto` |
| PUT | `/api/users/me` | `{ fullName, email }` | `UserDto` |
| PUT | `/api/users/me/password` | `{ currentPassword, newPassword }` | 204 (all refresh tokens revoked) |
| GET | `/api/users/search?q=as` | – | `UserSummary[]` (max 10, active users only) |

## 3. Admin (globalRole = ADMIN)

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/admin/users?q=&page=&size=` | – | `Page<UserDto>` |
| PUT | `/api/admin/users/{id}/role` | `{ globalRole }` | `UserDto` (400 if changing own role) |
| PUT | `/api/admin/users/{id}/status` | `{ status }` | `UserDto` (400 if suspending self) |
| GET | `/api/admin/stats` | – | `{ totalUsers, activeUsers, suspendedUsers, totalProjects, totalTasks, aiAnalysesLast7Days }` |
| GET | `/api/admin/activity?page=&size=` | – | `Page<ActivityDto>` (platform-wide) |

## 4. Projects

Roles are **per project**: whoever creates a project becomes its `MANAGER`.
Non-members get 404. Admins can read every project but act as a manager only if they are one.

| Method | Path | Who | Body | Response |
|---|---|---|---|---|
| GET | `/api/projects?includeArchived=false` | member | – | `ProjectSummary[]` |
| POST | `/api/projects` | any user | `{ name, description, status?, startDate?, endDate? }` | 201 `ProjectDetail` |
| GET | `/api/projects/{id}` | member | – | `ProjectDetail` |
| PUT | `/api/projects/{id}` | manager | `{ name, description, status, startDate, endDate }` | `ProjectDetail` |
| POST | `/api/projects/{id}/archive` | manager | – | `ProjectDetail` |
| POST | `/api/projects/{id}/unarchive` | manager | – | `ProjectDetail` |
| DELETE | `/api/projects/{id}` | admin | – | 204 (hard delete) |
| POST | `/api/projects/{id}/members` | manager | `{ username, projectRole }` | 201 `MemberDto` (409 if already a member) |
| PUT | `/api/projects/{id}/members/{userId}` | manager | `{ projectRole }` | `MemberDto` (400 if demoting last manager) |
| DELETE | `/api/projects/{id}/members/{userId}` | manager | – | 204 (400 if last manager; their tasks become unassigned) |
| POST | `/api/projects/{id}/labels` | member | `{ name, color }` | 201 `LabelDto` (409 on duplicate name) |
| DELETE | `/api/projects/{id}/labels/{labelId}` | manager | – | 204 |
| GET | `/api/projects/{id}/activity?page=&size=` | member | – | `Page<ActivityDto>` |

`endDate` must not be before `startDate` (400). Archived projects are read-only (400 on task writes).

```jsonc
// ProjectSummary
{ "id": 1, "name": "E-Commerce Platform", "description": "...", "status": "IN_PROGRESS",
  "startDate": "2026-12-01", "endDate": "2026-12-31", "archived": false,
  "myRole": "MANAGER",            // null for an admin who is not a member
  "memberCount": 4, "taskCount": 23, "completedTaskCount": 9, "completionPercent": 39 }

// ProjectDetail = ProjectSummary + 
{ "members": [ MemberDto ], "labels": [ LabelDto ], "createdAt": "...", "updatedAt": "..." }
```

## 5. Tasks & issues

An **issue is a task with `type: "BUG"`**. Bug-only fields: `severity`, `reproductionSteps`, `environment`.
`POST /api/issues` is a convenience alias that forces `type = BUG`.

| Method | Path | Who | Body | Response |
|---|---|---|---|---|
| GET | `/api/projects/{id}/tasks` | member | query: `status, priority, type, assigneeId, labelId, q, overdue, page, size` | `Page<TaskDto>` (newest first) |
| GET | `/api/projects/{id}/board` | member | query: `assigneeId, priority, labelId, type, q` | `{ "columns": { "TODO": TaskDto[], "IN_PROGRESS": [...], "IN_REVIEW": [...], "DONE": [...] } }` sorted by `position` |
| GET | `/api/tasks/my` | any | query: `status` | `TaskDto[]` assigned to me, open projects only |
| POST | `/api/tasks` | member | `CreateTaskRequest` | 201 `TaskDto` |
| POST | `/api/issues` | member | `CreateTaskRequest` (type ignored → BUG) | 201 `TaskDto` |
| GET | `/api/tasks/{id}` | member | – | `TaskDto` |
| PUT | `/api/tasks/{id}` | member* | `UpdateTaskRequest` | `TaskDto` |
| PATCH | `/api/tasks/{id}/move` | member | `{ status, beforeTaskId?, afterTaskId?, version }` | `TaskDto` |
| DELETE | `/api/tasks/{id}` | manager or reporter | – | 204 |
| GET | `/api/tasks/{id}/activity` | member | – | `ActivityDto[]` (oldest first) |
| GET | `/api/tasks/{id}/similar` | member | – | `SimilarTask[]` (possible duplicates, max 5) |

```jsonc
// CreateTaskRequest
{ "projectId": 1, "type": "TASK", "title": "Build cart page", "description": "...",
  "priority": "MEDIUM",               // default MEDIUM
  "severity": null, "reproductionSteps": null, "environment": null,
  "assigneeId": 4, "dueDate": "2026-12-20", "labelIds": [7, 8] }

// UpdateTaskRequest — full replacement of editable fields + the version you loaded
{ "title": "...", "description": "...", "status": "IN_REVIEW", "priority": "HIGH",
  "severity": "HIGH", "reproductionSteps": "...", "environment": "...",
  "assigneeId": 4, "dueDate": "2026-12-22", "labelIds": [7], "version": 4 }

// SimilarTask
{ "id": 9, "title": "Login crashes on submit", "type": "BUG", "status": "TODO", "similarity": 0.62 }
```

**Permission rules (*)**

- Any member: create tasks, edit title/description/labels/status/bug fields, assign a task **to themselves** or unassign themselves.
- Manager only: assign a task to someone else, change `priority` or `dueDate` of an existing task.
- Assignee must be a project member (400 otherwise).
- `dueDate` in the past is rejected on create (400).
- `version` mismatch → 409. The client should reload the task and reapply.

**Move / ordering.** `beforeTaskId` is the card that will be directly *above* the moved card in the
target column, `afterTaskId` the card directly *below*. Omit both to drop into an empty column (or at
the end). The server computes a fractional `position` between the neighbours and rebalances the column
when gaps get too small.

## 6. Comments

| Method | Path | Who | Body | Response |
|---|---|---|---|---|
| GET | `/api/tasks/{id}/comments` | member | – | `CommentDto[]` (oldest first) |
| POST | `/api/tasks/{id}/comments` | member | `{ body }` (1–5000 chars) | 201 `CommentDto` |
| PUT | `/api/comments/{id}` | author | `{ body }` | `CommentDto` |
| DELETE | `/api/comments/{id}` | author or manager | – | 204 |

```json
{ "id": 5, "taskId": 12, "author": { "id": 3, "username": "asha", "fullName": "Asha Rao" },
  "body": "Reproduced on staging.", "edited": false, "canEdit": true, "canDelete": true,
  "createdAt": "...", "updatedAt": "..." }
```

## 7. AI issue analysis

The AI only **suggests**. Nothing changes on the task until a manager approves, and they can accept
fields one by one (partial approval).

| Method | Path | Who | Body | Response |
|---|---|---|---|---|
| POST | `/api/issues/{id}/analyze?force=false` | member | – | `AnalysisDto` (cached result returned unless `force=true` or the issue text changed) |
| GET | `/api/issues/{id}/analysis` | member | – | latest `AnalysisDto` or 404 |
| POST | `/api/issues/{id}/approve-analysis` | manager | `ApproveAnalysisRequest` | `{ "analysis": AnalysisDto, "task": TaskDto }` |
| POST | `/api/issues/{id}/reject-analysis` | manager | `{ analysisId, reason? }` | `AnalysisDto` |

Rate limit: 5 analyses per user per minute (429). If the AI service is down, times out or returns
something invalid, the backend answers **503** with a human-readable message and the issue keeps working
with manual values.

```jsonc
// AnalysisDto
{
  "id": 21, "taskId": 12, "status": "PENDING_REVIEW",
  "summary": "Intermittent login failure",
  "suggestedSeverity": "HIGH", "suggestedPriority": "HIGH",
  "suggestedLabels": [ { "name": "authentication", "existing": true },
                       { "name": "session", "existing": false } ],
  "suggestions": [ "Check authentication logs", "Inspect session handling" ],
  "missingInformation": [ "Browser version", "Error message" ],
  "model": "openai/gpt-oss-120b",
  "cached": false,
  "createdAt": "...",
  "reviewedBy": null, "reviewedAt": null, "reviewNote": null,
  "acceptedFields": []          // e.g. ["severity", "labels"] after partial approval
}

// ApproveAnalysisRequest
{ "analysisId": 21, "acceptSeverity": true, "acceptPriority": false,
  "acceptedLabels": ["authentication", "session"] }   // subset of suggestedLabels
```

Accepting nothing is a 400 (use reject instead). Accepting a label that doesn't exist yet creates it in
the project. Status becomes `APPROVED` if everything was accepted, otherwise `PARTIALLY_APPROVED`.
Approving a stale analysis (not the latest for the issue) is a 409.

## 8. Dashboard

| Method | Path | Response |
|---|---|---|
| GET | `/api/dashboard/summary?projectId=` | `DashboardSummary` scoped to the caller's projects (admins: all) |

```json
{
  "totalProjects": 3, "activeProjects": 2,
  "totalTasks": 41, "completedTasks": 15, "pendingTasks": 26, "overdueTasks": 4,
  "tasksByStatus":   { "TODO": 12, "IN_PROGRESS": 9, "IN_REVIEW": 5, "DONE": 15 },
  "tasksByPriority": { "CRITICAL": 3, "HIGH": 10, "MEDIUM": 20, "LOW": 8 },
  "workload": [ { "userId": 4, "username": "dev_a", "fullName": "Developer A",
                  "open": 5, "inProgress": 2, "completed": 7 } ],
  "projectCompletion": [ { "projectId": 1, "name": "E-Commerce Platform",
                           "total": 23, "completed": 9, "completionPercent": 39 } ]
}
```

## 9. Health

- Backend: `GET /actuator/health`
- AI service: `GET /health`

---

## Internal: Backend → AI service

Not exposed publicly. Protected by a shared secret header `X-Internal-Api-Key`.

`POST http://ai-service:8000/analyze`

```json
// request
{ "title": "Login page crashes",
  "description": "The application crashes whenever users try to log in...",
  "reproduction_steps": "1. Open /login ...",
  "environment": "Chrome 131",
  "existing_labels": ["backend", "frontend", "authentication"] }

// 200 response
{ "summary": "Intermittent login failure",
  "severity": "HIGH", "priority": "HIGH",
  "labels": ["authentication", "backend", "login"],
  "suggestions": ["Check authentication logs", "Inspect session handling"],
  "missing_information": ["Browser version", "Error message"],
  "model": "openai/gpt-oss-120b",
  "injection_suspected": false }
```

| Status | Meaning |
|---|---|
| 401 | Missing/wrong internal key |
| 422 | Invalid input (e.g. empty description, too long) |
| 502 | LLM returned malformed output twice |
| 503 | LLM provider not configured / unreachable |
| 504 | LLM timed out |
