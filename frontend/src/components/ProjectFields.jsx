import { PROJECT_STATUSES, PROJECT_STATUS_LABELS } from '../utils/constants';
import { SelectField, TextArea, TextField } from './ui/Field';

/** Shared form fields for creating and editing a project. */
export default function ProjectFields({ form, setForm, errors, disabled = false }) {
  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  return (
    <div className="space-y-4">
      <TextField label="Name" value={form.name} onChange={update('name')} error={errors.name} disabled={disabled} required />
      <TextArea label="Description" rows={3} value={form.description} onChange={update('description')}
        error={errors.description} disabled={disabled} />
      <SelectField label="Status" value={form.status} onChange={update('status')} error={errors.status} disabled={disabled}>
        {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{PROJECT_STATUS_LABELS[s]}</option>)}
      </SelectField>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Start date" type="date" value={form.startDate} onChange={update('startDate')}
          error={errors.startDate} disabled={disabled} />
        <TextField label="End date" type="date" value={form.endDate} min={form.startDate || undefined}
          onChange={update('endDate')} error={errors.endDate} disabled={disabled} />
      </div>
    </div>
  );
}

export const emptyProjectForm = { name: '', description: '', status: 'PLANNING', startDate: '', endDate: '' };

/** Form state → request body (empty dates become null). */
export function toProjectRequest(form) {
  return {
    name: form.name.trim(),
    description: form.description,
    status: form.status,
    startDate: form.startDate || null,
    endDate: form.endDate || null,
  };
}
