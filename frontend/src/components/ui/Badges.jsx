import {
  ANALYSIS_STATUS_COLORS, ANALYSIS_STATUS_LABELS, PRIORITY_COLORS, PRIORITY_LABELS,
  PROJECT_ROLE_LABELS, PROJECT_STATUS_COLORS, PROJECT_STATUS_LABELS, SEVERITY_COLORS,
  SEVERITY_LABELS, STATUS_COLORS, STATUS_LABELS,
} from '../../utils/constants';
import { BugIcon, TaskIcon } from './Icons';

export function StatusBadge({ status }) {
  return <span className={`chip ${STATUS_COLORS[status]}`}>{STATUS_LABELS[status] ?? status}</span>;
}

export function PriorityBadge({ priority }) {
  if (!priority) return null;
  return <span className={`chip ${PRIORITY_COLORS[priority]}`} title="Priority">{PRIORITY_LABELS[priority]}</span>;
}

export function SeverityBadge({ severity }) {
  if (!severity) return null;
  return (
    <span className={`chip ${SEVERITY_COLORS[severity]}`} title="Severity">
      <span aria-hidden="true">sev</span> {SEVERITY_LABELS[severity]}
    </span>
  );
}

export function ProjectStatusBadge({ status }) {
  return <span className={`chip ${PROJECT_STATUS_COLORS[status]}`}>{PROJECT_STATUS_LABELS[status] ?? status}</span>;
}

export function RoleBadge({ role }) {
  if (!role) return <span className="chip bg-paper text-ink-soft ring-rule">Viewer (admin)</span>;
  const style = role === 'MANAGER' ? 'bg-ink text-sheet ring-ink' : 'bg-sheet text-ink-soft ring-rule';
  return <span className={`chip ${style}`}>{PROJECT_ROLE_LABELS[role]}</span>;
}

export function AnalysisStatusBadge({ status }) {
  if (!status) return null;
  return <span className={`chip ${ANALYSIS_STATUS_COLORS[status]}`}>{ANALYSIS_STATUS_LABELS[status]}</span>;
}

export function LabelChip({ label, onRemove }) {
  return (
    <span className="chip bg-sheet text-ink ring-rule">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: label.color }} aria-hidden="true" />
      {label.name}
      {onRemove && (
        <button type="button" onClick={onRemove} className="ml-0.5 text-ink-faint hover:text-bug" aria-label={`Remove label ${label.name}`}>
          ×
        </button>
      )}
    </span>
  );
}

export function TypeIcon({ type, className = '' }) {
  return type === 'BUG' ? (
    <span className={`inline-flex text-bug ${className}`} title="Bug"><BugIcon /><span className="sr-only">Bug</span></span>
  ) : (
    <span className={`inline-flex text-cobalt ${className}`} title="Task"><TaskIcon /><span className="sr-only">Task</span></span>
  );
}
