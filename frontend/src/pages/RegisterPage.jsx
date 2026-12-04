import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { ApiError } from '../components/ui/Feedback';
import { TextField } from '../components/ui/Field';
import { useAuth } from '../context/AuthContext';
import { getFieldErrors } from '../utils/errors';
import { validateRegister } from '../utils/validation';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', username: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateRegister(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    setServerError(null);
    try {
      await register(form);
      navigate('/', { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err)); // e.g. { username: "already taken" }
      setServerError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="You’ll be able to create projects right away.">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && <ApiError error={serverError} />}
        <TextField label="Full name" autoComplete="name" value={form.fullName} onChange={update('fullName')} error={errors.fullName} />
        <TextField label="Username" autoComplete="username" value={form.username} onChange={update('username')}
          error={errors.username} hint="3–30 letters, digits or underscores" />
        <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={update('email')} error={errors.email} />
        <TextField label="Password" type="password" autoComplete="new-password" value={form.password}
          onChange={update('password')} error={errors.password} hint="At least 8 characters, with a letter and a digit" />
        <button type="submit" className="btn-primary w-full py-2.5" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-sm text-ink-soft">
        Already have an account? <Link to="/login" className="font-medium text-cobalt hover:underline">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
