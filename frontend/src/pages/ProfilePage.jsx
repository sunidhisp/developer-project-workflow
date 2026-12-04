import { useState } from 'react';
import { usersApi } from '../api/users';
import PageHeader from '../components/PageHeader';
import { TextField } from '../components/ui/Field';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { GLOBAL_ROLE_LABELS } from '../utils/constants';
import { validatePassword } from '../utils/validation';

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState({ fullName: user.fullName, email: user.email });
  const [profileErrors, setProfileErrors] = useState({});
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [busy, setBusy] = useState(false);

  async function saveProfile(e) {
    e.preventDefault();
    setBusy(true);
    try {
      updateUser(await usersApi.updateMe({ fullName: profile.fullName.trim(), email: profile.email.trim() }));
      setProfileErrors({});
      toast.success('Profile updated');
    } catch (err) {
      setProfileErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    const errs = {};
    const pwError = validatePassword(pw.newPassword);
    if (pwError) errs.newPassword = pwError;
    if (pw.newPassword !== pw.confirm) errs.confirm = 'Passwords do not match';
    if (Object.keys(errs).length) { setPwErrors(errs); return; }
    setBusy(true);
    try {
      await usersApi.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      toast.success('Password changed. Please sign in again.');
      logout();   // the server revoked every session, including this one
    } catch (err) {
      setPwErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Profile" description={`@${user.username} · ${GLOBAL_ROLE_LABELS[user.globalRole]}`} />
      <form onSubmit={saveProfile} className="panel space-y-4 p-5">
        <h2 className="text-lg font-semibold">Your details</h2>
        <TextField label="Full name" value={profile.fullName} maxLength={100} required error={profileErrors.fullName}
          onChange={(e) => setProfile((p) => ({ ...p, fullName: e.target.value }))} />
        <TextField label="Email" type="email" value={profile.email} maxLength={254} required error={profileErrors.email}
          onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} />
        <div className="flex justify-end"><button type="submit" className="btn-primary" disabled={busy}>Save</button></div>
      </form>

      <form onSubmit={changePassword} className="panel mt-5 space-y-4 p-5">
        <h2 className="text-lg font-semibold">Change password</h2>
        <p className="text-sm text-ink-soft">Changing your password signs you out on every device.</p>
        <TextField label="Current password" type="password" autoComplete="current-password" value={pw.currentPassword} required
          error={pwErrors.currentPassword} onChange={(e) => setPw((p) => ({ ...p, currentPassword: e.target.value }))} />
        <TextField label="New password" type="password" autoComplete="new-password" value={pw.newPassword} required
          error={pwErrors.newPassword} hint="At least 8 characters with a letter and a digit"
          onChange={(e) => setPw((p) => ({ ...p, newPassword: e.target.value }))} />
        <TextField label="Confirm new password" type="password" autoComplete="new-password" value={pw.confirm} required
          error={pwErrors.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} />
        <div className="flex justify-end"><button type="submit" className="btn-primary" disabled={busy}>Change password</button></div>
      </form>
    </div>
  );
}
