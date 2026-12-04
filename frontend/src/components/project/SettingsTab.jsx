import { useEffect, useState } from 'react';
import { projectsApi } from '../../api/projects';
import { usersApi } from '../../api/users';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { LABEL_COLOR_PRESETS, PROJECT_ROLES, PROJECT_ROLE_LABELS } from '../../utils/constants';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';
import { displayName } from '../../utils/format';
import { isManager } from '../../utils/permissions';
import ProjectFields from '../ProjectFields';
import Avatar from '../ui/Avatar';
import { LabelChip } from '../ui/Badges';

function DetailsSection({ project, onSaved, canEdit }) {
  const toast = useToast();
  const [form, setForm] = useState({
    name: project.name, description: project.description ?? '', status: project.status,
    startDate: project.startDate ?? '', endDate: project.endDate ?? '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  async function save(e) {
    e.preventDefault();
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setErrors({ endDate: 'End date cannot be before the start date' });
      return;
    }
    setSaving(true);
    try {
      const saved = await projectsApi.update(project.id, {
        ...form, startDate: form.startDate || null, endDate: form.endDate || null,
      });
      setErrors({});
      onSaved(saved);
      toast.success('Project saved');
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive() {
    try {
      const saved = project.archived ? await projectsApi.unarchive(project.id) : await projectsApi.archive(project.id);
      onSaved(saved);
      toast.success(saved.archived ? 'Project archived' : 'Project restored');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  return (
    <section className="panel p-5">
      <h2 className="mb-4 text-lg font-semibold">Details</h2>
      <form onSubmit={save}>
        <fieldset disabled={!canEdit} className="space-y-4">
          <ProjectFields form={form} setForm={setForm} errors={errors} />
        </fieldset>
        {canEdit && (
          <div className="mt-5 flex flex-wrap justify-between gap-2">
            <button type="button" className="btn-secondary" onClick={toggleArchive}>
              {project.archived ? 'Restore from archive' : 'Archive project'}
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
          </div>
        )}
      </form>
    </section>
  );
}

function MembersSection({ project, onChanged, canEdit }) {
  const toast = useToast();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [role, setRole] = useState('MEMBER');
  const debounced = useDebounce(query, 250);

  useEffect(() => {
    let active = true;
    if (debounced.trim().length < 2) { setResults([]); return undefined; }
    usersApi.search(debounced.trim()).then((r) => active && setResults(r)).catch(() => active && setResults([]));
    return () => { active = false; };
  }, [debounced]);

  const memberIds = new Set(project.members.map((m) => m.userId));

  async function run(action, success) {
    try {
      await action();
      toast.success(success);
      onChanged();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  return (
    <section className="panel p-5">
      <h2 className="mb-4 text-lg font-semibold">Members</h2>
      <ul className="divide-y divide-rule">
        {project.members.map((m) => (
          <li key={m.userId} className="flex flex-wrap items-center gap-3 py-2.5">
            <Avatar user={m} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{displayName(m)}{m.userId === user?.id && ' (you)'}</p>
              <p className="text-xs text-ink-faint">@{m.username}</p>
            </div>
            {canEdit ? (
              <>
                <select
                  className="input w-auto py-1 text-sm"
                  aria-label={`Role for ${displayName(m)}`}
                  value={m.projectRole}
                  onChange={(e) => run(() => projectsApi.changeMemberRole(project.id, m.userId, e.target.value), 'Role updated')}
                >
                  {PROJECT_ROLES.map((r) => <option key={r} value={r}>{PROJECT_ROLE_LABELS[r]}</option>)}
                </select>
                <button type="button" className="btn-ghost btn-sm text-bug"
                  onClick={() => window.confirm(`Remove ${displayName(m)}? Their tasks become unassigned.`)
                    && run(() => projectsApi.removeMember(project.id, m.userId), 'Member removed')}>
                  Remove
                </button>
              </>
            ) : (
              <span className="text-xs text-ink-soft">{PROJECT_ROLE_LABELS[m.projectRole]}</span>
            )}
          </li>
        ))}
      </ul>

      {canEdit && !project.archived && (
        <div className="mt-4 border-t border-rule pt-4">
          <p className="field-label">Add a member</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="input flex-1" placeholder="Search by name or username" aria-label="Search users"
              value={query} onChange={(e) => setQuery(e.target.value)} maxLength={50} />
            <select className="input sm:w-36" aria-label="Role for new member" value={role} onChange={(e) => setRole(e.target.value)}>
              {PROJECT_ROLES.map((r) => <option key={r} value={r}>{PROJECT_ROLE_LABELS[r]}</option>)}
            </select>
          </div>
          {results.length > 0 && (
            <ul className="mt-2 divide-y divide-rule rounded-md border border-rule">
              {results.map((u) => (
                <li key={u.id} className="flex items-center gap-3 px-3 py-2">
                  <Avatar user={u} />
                  <span className="flex-1 text-sm">{displayName(u)} <span className="text-ink-faint">@{u.username}</span></span>
                  {memberIds.has(u.id) ? <span className="text-xs text-ink-faint">Member</span> : (
                    <button type="button" className="btn-secondary btn-sm"
                      onClick={() => run(() => projectsApi.addMember(project.id, { username: u.username, projectRole: role }),
                        `${displayName(u)} added`).then(() => setQuery(''))}>
                      Add
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function LabelsSection({ project, onChanged, canEdit }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [color, setColor] = useState(LABEL_COLOR_PRESETS[0]);
  const [error, setError] = useState('');
  const canCreate = !!project.myRole && !project.archived;

  async function create(e) {
    e.preventDefault();
    const clean = name.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{0,29}$/.test(clean)) {
      setError('Use lowercase letters, digits and dashes (max 30)');
      return;
    }
    try {
      await projectsApi.createLabel(project.id, { name: clean, color });
      setName('');
      setError('');
      onChanged();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function remove(label) {
    if (!window.confirm(`Delete label "${label.name}"? It will be removed from all tasks.`)) return;
    try {
      await projectsApi.deleteLabel(project.id, label.id);
      onChanged();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  return (
    <section className="panel p-5">
      <h2 className="mb-4 text-lg font-semibold">Labels</h2>
      <div className="flex flex-wrap gap-2">
        {project.labels.length === 0 && <p className="text-sm text-ink-soft">No labels yet.</p>}
        {project.labels.map((l) => (
          <LabelChip key={l.id} label={l} onRemove={canEdit && !project.archived ? () => remove(l) : undefined} />
        ))}
      </div>
      {canCreate && (
        <form onSubmit={create} className="mt-4 flex flex-col gap-2 border-t border-rule pt-4 sm:flex-row sm:items-start">
          <div className="flex-1">
            <input className={`input ${error ? 'input-error' : ''}`} placeholder="new-label" aria-label="Label name"
              value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
            {error && <p className="field-error">{error}</p>}
          </div>
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Label colour">
            {LABEL_COLOR_PRESETS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c}
                onClick={() => setColor(c)}
                className={`h-6 w-6 rounded-full ring-offset-2 ${color === c ? 'ring-2 ring-ink' : ''}`}
                style={{ backgroundColor: c }} />
            ))}
          </div>
          <button type="submit" className="btn-secondary">Add label</button>
        </form>
      )}
    </section>
  );
}

export default function SettingsTab({ project, setProject, reload }) {
  const canEdit = isManager(project);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {!canEdit && (
        <p className="rounded-md bg-paper px-4 py-3 text-sm text-ink-soft ring-1 ring-rule lg:col-span-2">
          Only project managers can change these settings.
        </p>
      )}
      <div className="space-y-5">
        <DetailsSection key={project.updatedAt} project={project} onSaved={setProject} canEdit={canEdit} />
        <LabelsSection project={project} onChanged={reload} canEdit={canEdit} />
      </div>
      <MembersSection project={project} onChanged={reload} canEdit={canEdit} />
    </div>
  );
}
