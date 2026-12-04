import { useState } from 'react';
import { tasksApi } from '../../api/tasks';
import { useAuth } from '../../context/AuthContext';
import { PRIORITIES, PRIORITY_LABELS, SEVERITIES, SEVERITY_LABELS } from '../../utils/constants';
import { getFieldErrors } from '../../utils/errors';
import { todayIso } from '../../utils/format';
import { validateTask } from '../../utils/validation';
import { BugIcon, TaskIcon } from '../ui/Icons';
import { ApiError } from '../ui/Feedback';
import { SelectField, TextArea, TextField } from '../ui/Field';
import Modal from '../ui/Modal';
import AssigneeSelect from './AssigneeSelect';
import LabelPicker from './LabelPicker';

/** Create a task (POST /tasks) or report a bug (POST /issues). */
export default function TaskFormModal({ project, initialType = 'TASK', onClose, onCreated }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    type: initialType, title: '', description: '', priority: 'MEDIUM', severity: 'MEDIUM',
    reproductionSteps: '', environment: '', assigneeId: null, dueDate: '', labelIds: [],
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [saving, setSaving] = useState(false);
  const isBug = form.type === 'BUG';
  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const update = (field) => (e) => set(field, e.target.value);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateTask(form, { isNew: true, today: todayIso() });
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    const body = {
      projectId: project.id,
      type: form.type,
      title: form.title.trim(),
      description: form.description,
      priority: form.priority,
      severity: isBug ? form.severity : null,
      reproductionSteps: isBug ? form.reproductionSteps : null,
      environment: isBug ? form.environment : null,
      assigneeId: form.assigneeId,
      dueDate: form.dueDate || null,
      labelIds: form.labelIds,
    };
    setSaving(true);
    setServerError(null);
    try {
      const task = isBug ? await tasksApi.createIssue(body) : await tasksApi.createTask(body);
      onCreated(task);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(err);
      setSaving(false);
    }
  };

  const typeButton = (type, label, Icon) => (
    <button
      type="button"
      role="radio"
      aria-checked={form.type === type}
      onClick={() => set('type', type)}
      className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
        form.type === type ? (type === 'BUG' ? 'bg-bug text-sheet' : 'bg-cobalt text-on-cobalt') : 'text-ink-soft hover:text-ink'
      }`}
    >
      <Icon /> {label}
    </button>
  );

  return (
    <Modal
      size="lg"
      title={isBug ? 'Report a bug' : 'New task'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="task-form" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : isBug ? 'Report bug' : 'Create task'}
          </button>
        </>
      }
    >
      <form id="task-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && <ApiError error={serverError} />}
        <div role="radiogroup" aria-label="Type" className="flex gap-1 rounded-lg border border-rule bg-paper p-1">
          {typeButton('TASK', 'Task', TaskIcon)}
          {typeButton('BUG', 'Bug', BugIcon)}
        </div>

        <TextField label="Title" value={form.title} onChange={update('title')} error={errors.title} required
          placeholder={isBug ? 'What’s broken?' : 'What needs doing?'} />
        <TextArea label="Description" value={form.description} onChange={update('description')} error={errors.description}
          placeholder={isBug ? 'What happened, and what did you expect instead?' : ''} />

        {isBug && (
          <div className="space-y-4 rounded-lg border border-bug/20 bg-bug-tint/40 p-4">
            <SelectField label="Severity" value={form.severity} onChange={update('severity')} error={errors.severity}
              hint="How bad is the impact? You can ask the AI for a second opinion after reporting.">
              {SEVERITIES.map((s) => <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>)}
            </SelectField>
            <TextArea label="Steps to reproduce" rows={3} value={form.reproductionSteps} onChange={update('reproductionSteps')}
              error={errors.reproductionSteps} placeholder={'1. Open /login\n2. Submit the form\n3. …'} />
            <TextField label="Environment" value={form.environment} onChange={update('environment')}
              error={errors.environment} placeholder="Chrome 131 / macOS" />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField label="Priority" value={form.priority} onChange={update('priority')} error={errors.priority}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
          </SelectField>
          <AssigneeSelect project={project} currentUser={user} value={form.assigneeId}
            onChange={(v) => set('assigneeId', v)} error={errors.assigneeId} />
          <TextField label="Due date" type="date" min={todayIso()} value={form.dueDate} onChange={update('dueDate')} error={errors.dueDate} />
        </div>

        <LabelPicker labels={project.labels} selectedIds={form.labelIds} onChange={(ids) => set('labelIds', ids)} />
      </form>
    </Modal>
  );
}
