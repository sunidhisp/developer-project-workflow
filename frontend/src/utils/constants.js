// Central place for enum values, human labels and colour classes.
// Values match the API contract exactly.

export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];
export const PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
export const SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
export const TASK_TYPES = ['TASK', 'BUG'];
export const PROJECT_STATUSES = ['PLANNING', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED'];
export const PROJECT_ROLES = ['MANAGER', 'MEMBER'];
export const GLOBAL_ROLES = ['ADMIN', 'USER'];
export const ACCOUNT_STATUSES = ['ACTIVE', 'SUSPENDED'];
export const ANALYSIS_STATUSES = ['PENDING_REVIEW', 'APPROVED', 'PARTIALLY_APPROVED', 'REJECTED'];

export const STATUS_LABELS = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  IN_REVIEW: 'In review',
  DONE: 'Done',
};

export const PRIORITY_LABELS = { CRITICAL: 'Critical', HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
export const SEVERITY_LABELS = PRIORITY_LABELS;
export const TYPE_LABELS = { TASK: 'Task', BUG: 'Bug' };
export const PROJECT_STATUS_LABELS = {
  PLANNING: 'Planning',
  IN_PROGRESS: 'In progress',
  ON_HOLD: 'On hold',
  COMPLETED: 'Completed',
};
export const PROJECT_ROLE_LABELS = { MANAGER: 'Manager', MEMBER: 'Member' };
export const GLOBAL_ROLE_LABELS = { ADMIN: 'Admin', USER: 'User' };
export const ACCOUNT_STATUS_LABELS = { ACTIVE: 'Active', SUSPENDED: 'Suspended' };
export const ANALYSIS_STATUS_LABELS = {
  PENDING_REVIEW: 'Waiting for review',
  APPROVED: 'Approved',
  PARTIALLY_APPROVED: 'Partly approved',
  REJECTED: 'Rejected',
};

// Tailwind classes (kept as full strings so Tailwind's scanner picks them up)
export const STATUS_COLORS = {
  TODO: 'bg-neutral-tint text-neutral-ink ring-neutral/40',
  IN_PROGRESS: 'bg-cobalt-tint text-cobalt-dark ring-cobalt/30',
  IN_REVIEW: 'bg-review-tint text-review-ink ring-review/40',
  DONE: 'bg-ok-tint text-ok-ink ring-ok/40',
};

export const STATUS_DOT = {
  TODO: 'bg-neutral',
  IN_PROGRESS: 'bg-cobalt',
  IN_REVIEW: 'bg-review',
  DONE: 'bg-ok',
};

export const PRIORITY_COLORS = {
  CRITICAL: 'bg-bug text-sheet ring-bug',
  HIGH: 'bg-warn-tint text-warn-ink ring-warn/40',
  MEDIUM: 'bg-info-tint text-info-ink ring-info/40',
  LOW: 'bg-neutral-tint text-neutral-ink ring-neutral/30',
};

export const SEVERITY_COLORS = {
  CRITICAL: 'bg-bug-tint text-bug-ink ring-bug/40',
  HIGH: 'bg-warn-tint text-warn-ink ring-warn/40',
  MEDIUM: 'bg-warn-tint text-warn-ink ring-warn/30',
  LOW: 'bg-neutral-tint text-neutral-ink ring-neutral/30',
};

export const PROJECT_STATUS_COLORS = {
  PLANNING: 'bg-neutral-tint text-neutral-ink ring-neutral/40',
  IN_PROGRESS: 'bg-cobalt-tint text-cobalt-dark ring-cobalt/30',
  ON_HOLD: 'bg-warn-tint text-warn-ink ring-warn/30',
  COMPLETED: 'bg-ok-tint text-ok-ink ring-ok/40',
};

export const ANALYSIS_STATUS_COLORS = {
  PENDING_REVIEW: 'bg-marker-tint text-marker-ink ring-marker/40',
  APPROVED: 'bg-ok-tint text-ok-ink ring-ok/40',
  PARTIALLY_APPROVED: 'bg-info-tint text-info-ink ring-info/40',
  REJECTED: 'bg-neutral-tint text-neutral-ink ring-neutral/40',
};

// Chart colours (validated categorical palette for the workload chart)
export const CHART_COLORS = {
  // CSS variables so charts follow light/dark mode
  open: 'rgb(var(--c-warn))',
  inProgress: 'rgb(var(--c-info))',
  completed: 'rgb(var(--c-cobalt))',
  single: 'rgb(var(--c-cobalt))',
};

export const LABEL_COLOR_PRESETS = [
  '#2443C9', '#1F9D7A', '#D08A00', '#C2362F', '#7C3AED', '#0E7490', '#BE185D', '#4A5568',
];

export const DEFAULT_PAGE_SIZE = 20;
