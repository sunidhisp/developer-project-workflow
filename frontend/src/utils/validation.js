// Client-side validation mirroring the backend rules in the API contract.
// Each validator returns an object of { field: message }; empty means valid.

const USERNAME_RE = /^[a-zA-Z0-9_]{3,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateUsername(username) {
  if (!username?.trim()) return 'Username is required';
  if (!USERNAME_RE.test(username)) return 'Use 3–30 letters, digits or underscores';
  return null;
}

export function validateEmail(email) {
  if (!email?.trim()) return 'Email is required';
  if (!EMAIL_RE.test(email)) return 'Enter a valid email address';
  return null;
}

export function validatePassword(password) {
  if (!password) return 'Password is required';
  if (password.length < 8) return 'Use at least 8 characters';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Include at least one letter and one digit';
  return null;
}

function collect(entries) {
  return Object.fromEntries(entries.filter(([, message]) => message));
}

export function validateRegister({ username, email, password, fullName }) {
  return collect([
    ['fullName', fullName?.trim() ? null : 'Full name is required'],
    ['username', validateUsername(username)],
    ['email', validateEmail(email)],
    ['password', validatePassword(password)],
  ]);
}

export function validateLogin({ usernameOrEmail, password }) {
  return collect([
    ['usernameOrEmail', usernameOrEmail?.trim() ? null : 'Enter your username or email'],
    ['password', password ? null : 'Enter your password'],
  ]);
}

export function validateProject({ name, startDate, endDate }) {
  return collect([
    ['name', name?.trim() ? null : 'Project name is required'],
    ['endDate', startDate && endDate && endDate < startDate ? 'End date cannot be before the start date' : null],
  ]);
}

export function validateProfile({ fullName, email }) {
  return collect([
    ['fullName', fullName?.trim() ? null : 'Full name is required'],
    ['email', validateEmail(email)],
  ]);
}

export function validatePasswordChange({ currentPassword, newPassword, confirmPassword }) {
  return collect([
    ['currentPassword', currentPassword ? null : 'Enter your current password'],
    ['newPassword', validatePassword(newPassword)],
    ['confirmPassword', newPassword === confirmPassword ? null : 'Passwords do not match'],
  ]);
}

export function validateTask({ title, dueDate }, { isNew, today }) {
  return collect([
    ['title', title?.trim() ? null : 'Title is required'],
    ['dueDate', isNew && dueDate && dueDate < today ? 'Due date cannot be in the past' : null],
  ]);
}
