// Date / name formatting helpers.

const dateFormatter = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' });
const shortDateFormatter = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });

// "2026-12-20" is a LocalDate – parse it as a local calendar date, not UTC midnight.
export function parseLocalDate(value) {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDate(value) {
  const date = parseLocalDate(value);
  return date ? dateFormatter.format(date) : '—';
}

export function formatShortDate(value) {
  const date = parseLocalDate(value);
  return date ? shortDateFormatter.format(date) : '';
}

export function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' });
}

export function todayIso() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const UNITS = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];
const relativeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function relativeTime(isoTimestamp, now = Date.now()) {
  if (!isoTimestamp) return '';
  const seconds = Math.round((new Date(isoTimestamp).getTime() - now) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relativeFormatter.format(Math.round(seconds / size), unit);
  }
  return 'just now';
}

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function displayName(user) {
  if (!user) return 'Someone';
  return user.fullName || user.username;
}

export function firstName(user) {
  return displayName(user).split(' ')[0];
}
