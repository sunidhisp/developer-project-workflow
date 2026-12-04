import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { tasksApi } from '../api/tasks';
import ActivityFeed from '../components/ActivityFeed';
import AnalysisPanel from '../components/analysis/AnalysisPanel';
import AssigneeSelect from '../components/tasks/AssigneeSelect';
import Comments from '../components/tasks/Comments';
import LabelPicker from '../components/tasks/LabelPicker';
import { StatusBadge, TypeIcon } from '../components/ui/Badges';
import { ApiError, Skeleton } from '../components/ui/Feedback';
import { SelectField, TextArea, TextField } from '../components/ui/Field';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useApi } from '../hooks/useApi';
import { useProject } from '../hooks/useProject';
import {
  PRIORITIES, PRIORITY_LABELS, SEVERITIES, SEVERITY_LABELS, STATUS_LABELS, TASK_STATUSES,
} from '../utils/constants';
import { getErrorMessage, getFieldErrors, getStatus } from '../utils/errors';
import { displayName, formatDateTime } from '../utils/format';
import { canDeleteTask, isManager } from '../utils/permissions';
import NotFoundPage from './NotFoundPage';

function toForm(task) {
  return {
    title: task.title,
    description: task.description ?? '',
    status: task.status,
    priority: task.priority,
    severity: task.severity ?? '',
    reproductionSteps: task.reproductionSteps ?? '',
    environment: task.environment ?? '',
    assigneeId: task.assignee?.id ?? null,
    dueDate: task.dueDate ?? '',
    labelIds: task.labels.map((l) => l.id),
  };
}

function SimilarTasks({ taskId }) {
  const fetcher = useCallback(() => tasksApi.similar(taskId), [taskId]);
  const { data } = useApi(fetcher);
  if (!data?.length) return null;
  return (
    <section className="panel p-5">
      <h2 className="text-lg font-semibold">Possible duplicates</h2>
      <ul className="mt-2 space-y-2">
        {data.map((s) => (
          <li key={s.id} className="flex items-center gap-2 text-sm">
            <TypeIcon type={s.type} />
            <Link to={`/tasks/${s.id}`} className="flex-1 hover:text-cobalt">{s.title}</Link>
            <span className="tabular-nums text-xs text-ink-faint" title="Title similarity">{Math.round(s.similarity * 100)}%</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function History({ taskId, refreshKey }) {
  const fetcher = useCallback(() => tasksApi.activity(taskId), [taskId]);
  const { data, reload } = useApi(fetcher);
  useEffect(() => { if (refreshKey) reload(); }, [refreshKey, reload]);
  return (
    <section className="panel px-5 pt-5">
      <h2 className="text-lg font-semibold">History</h2>
      <ActivityFeed items={data ?? []} />
    </section>
  );
}

export default function TaskDetailPage() {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const fetcher = useCallback(() => tasksApi.get(taskId), [taskId]);
  const { data: task, setData: setTask, loading, error, reload } = useApi(fetcher);
  const { project } = useProject(task?.projectId ?? null);

  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);

  useEffect(() => { if (task) setForm(toForm(task)); }, [task]);

  if (error && getStatus(error) === 404) return <NotFoundPage />;
  if (error) return <ApiError error={error} onRetry={reload} />;
  if ((loading && !task) || !form || !project || project.id !== task.projectId) {
    return <div className="space-y-4"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-80" /></div>;
  }

  const manager = isManager(project);
  const canEdit = !!project.myRole && !project.archived;
  const isBug = task.type === 'BUG';
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  function applySaved(saved) {
    setTask(saved);
    setHistoryKey((k) => k + 1);
  }

  async function save(e) {
    e.preventDefault();
    if (!form.title.trim()) {
      setErrors({ title: 'Title is required' });
      return;
    }
    setSaving(true);
    try {
      const saved = await tasksApi.update(task.id, {
        ...form,
        severity: isBug ? form.severity || null : null,
        reproductionSteps: isBug ? form.reproductionSteps || null : null,
        environment: form.environment || null,
        dueDate: form.dueDate || null,
        version: task.version,
      });
      setErrors({});
      applySaved(saved);
      toast.success('Saved');
    } catch (err) {
      if (getStatus(err) === 409) {
        toast.error('Someone else changed this task. Showing the latest version — reapply your edits.');
        reload();
      } else {
        setErrors(getFieldErrors(err));
        toast.error(getErrorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    try {
      await tasksApi.remove(task.id);
      toast.success('Task deleted');
      navigate(`/projects/${task.projectId}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <Link to={`/projects/${task.projectId}`} className="text-ink-soft hover:text-cobalt">{task.projectName}</Link>
        <span className="text-ink-faint">/</span>
        <TypeIcon type={task.type} />
        <span className="text-ink-soft">{isBug ? 'Bug' : 'Task'} #{task.id}</span>
        <StatusBadge status={task.status} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <form onSubmit={save} className="panel p-5">
            <fieldset disabled={!canEdit || saving} className="space-y-4">
              <TextField label="Title" value={form.title} onChange={set('title')} error={errors.title} maxLength={200} required />
              <TextArea label="Description" rows={6} value={form.description} onChange={set('description')} error={errors.description} maxLength={10000} />
              {isBug && (
                <>
                  <TextArea label="Steps to reproduce" rows={4} value={form.reproductionSteps} onChange={set('reproductionSteps')} maxLength={5000} />
                  <TextField label="Environment" value={form.environment} onChange={set('environment')} maxLength={500}
                    hint="Browser, OS, app version…" />
                </>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField label="Status" value={form.status} onChange={set('status')}>
                  {TASK_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                </SelectField>
                <SelectField label="Priority" value={form.priority} onChange={set('priority')} disabled={!manager}
                  hint={!manager ? 'Only managers can change priority.' : undefined}>
                  {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
                </SelectField>
                {isBug && (
                  <SelectField label="Severity" value={form.severity} onChange={set('severity')}>
                    <option value="">Not set</option>
                    {SEVERITIES.map((s) => <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>)}
                  </SelectField>
                )}
                <TextField label="Due date" type="date" value={form.dueDate} onChange={set('dueDate')} disabled={!manager}
                  hint={!manager ? 'Only managers can change the due date.' : undefined} />
                <AssigneeSelect project={project} currentUser={user} value={form.assigneeId}
                  currentAssignee={task.assignee} onChange={(id) => setForm((f) => ({ ...f, assigneeId: id }))} />
              </div>

              <LabelPicker labels={project.labels} selectedIds={form.labelIds}
                onChange={(ids) => setForm((f) => ({ ...f, labelIds: ids }))} />
            </fieldset>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-4">
              <p className="text-xs text-ink-faint">
                Reported by {displayName(task.reporter)} · updated {formatDateTime(task.updatedAt)}
              </p>
              <div className="flex gap-2">
                {canEdit && canDeleteTask(project, task, user) && (
                  <button type="button" className="btn-ghost text-bug" onClick={remove}>Delete</button>
                )}
                {canEdit && <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>}
              </div>
            </div>
          </form>

          <Comments taskId={task.id} canComment={canEdit} />
        </div>

        <aside className="space-y-5">
          {isBug && (
            <AnalysisPanel key={task.id} task={task} canRequest={canEdit} canReview={manager && canEdit}
              onTaskUpdated={applySaved} />
          )}
          <SimilarTasks taskId={task.id} />
          <History taskId={task.id} refreshKey={historyKey} />
        </aside>
      </div>
    </div>
  );
}
