import { PRIORITIES, PRIORITY_LABELS, STATUS_LABELS, TASK_STATUSES, TYPE_LABELS, TASK_TYPES } from '../../utils/constants';
import { displayName } from '../../utils/format';

/** Shared filter bar for the board and list views. `value` is a plain object of filter strings. */
export default function TaskFilters({ project, value, onChange, showStatus = false }) {
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  return (
    <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
      <input
        type="search"
        className="input col-span-2 sm:w-56"
        placeholder="Search tasks…"
        aria-label="Search tasks"
        value={value.q}
        onChange={set('q')}
        maxLength={100}
      />
      <select className="input sm:w-auto" aria-label="Filter by assignee" value={value.assigneeId} onChange={set('assigneeId')}>
        <option value="">Anyone</option>
        {project.members.map((m) => <option key={m.userId} value={m.userId}>{displayName(m)}</option>)}
      </select>
      <select className="input sm:w-auto" aria-label="Filter by priority" value={value.priority} onChange={set('priority')}>
        <option value="">Any priority</option>
        {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
      </select>
      <select className="input sm:w-auto" aria-label="Filter by label" value={value.labelId} onChange={set('labelId')}>
        <option value="">Any label</option>
        {project.labels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
      <select className="input sm:w-auto" aria-label="Filter by type" value={value.type} onChange={set('type')}>
        <option value="">Tasks and bugs</option>
        {TASK_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}s only</option>)}
      </select>
      {showStatus && (
        <>
          <select className="input sm:w-auto" aria-label="Filter by status" value={value.status} onChange={set('status')}>
            <option value="">Any status</option>
            {TASK_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={value.overdue} onChange={(e) => onChange({ ...value, overdue: e.target.checked })} />
            Overdue only
          </label>
        </>
      )}
    </div>
  );
}

export const EMPTY_FILTERS = { q: '', assigneeId: '', priority: '', labelId: '', type: '', status: '', overdue: false };
