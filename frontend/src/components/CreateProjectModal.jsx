import { useState } from 'react';
import { projectsApi } from '../api/projects';
import { getFieldErrors } from '../utils/errors';
import { validateProject } from '../utils/validation';
import ProjectFields, { emptyProjectForm, toProjectRequest } from './ProjectFields';
import { ApiError } from './ui/Feedback';
import Modal from './ui/Modal';

export default function CreateProjectModal({ onClose, onCreated }) {
  const [form, setForm] = useState(emptyProjectForm);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateProject(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;
    setSaving(true);
    setServerError(null);
    try {
      const project = await projectsApi.create(toProjectRequest(form));
      onCreated(project);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(err);
      setSaving(false);
    }
  };

  return (
    <Modal
      title="New project"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="create-project" className="btn-primary" disabled={saving}>
            {saving ? 'Creating…' : 'Create project'}
          </button>
        </>
      }
    >
      <form id="create-project" onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && <ApiError error={serverError} />}
        <ProjectFields form={form} setForm={setForm} errors={errors} />
        <p className="text-xs text-ink-soft">You’ll be the manager of this project.</p>
      </form>
    </Modal>
  );
}
