import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { ApiError } from '../components/ui/Feedback';
import { TextField } from '../components/ui/Field';
import { useAuth } from '../context/AuthContext';
import { getFieldErrors, getStatus } from '../utils/errors';
import { validateLogin } from '../utils/validation';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ usernameOrEmail: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateLogin(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    setServerError(null);
    try {
      await login(form);
      navigate(location.state?.from?.pathname ?? '/', { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const status = getStatus(serverError);
  const friendly =
    status === 429 ? 'Too many sign-in attempts. Wait a minute and try again.'
      : status === 401 ? 'That username/email and password don’t match.'
        : status === 403 ? 'This account is suspended. Contact an administrator.'
          : null;

  return (
    <AuthLayout title="Sign in" subtitle="Welcome back.">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && (friendly
          ? <p role="alert" className="rounded-md border border-bug/30 bg-bug-tint px-4 py-3 text-sm text-bug">{friendly}</p>
          : <ApiError error={serverError} />)}
        <TextField label="Username or email" autoComplete="username" value={form.usernameOrEmail}
          onChange={update('usernameOrEmail')} error={errors.usernameOrEmail} />
        <TextField label="Password" type="password" autoComplete="current-password" value={form.password}
          onChange={update('password')} error={errors.password} />
        <button type="submit" className="btn-primary w-full py-2.5" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="mt-6 text-sm text-ink-soft">
        New to DevFlow? <Link to="/register" className="font-medium text-cobalt hover:underline">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
