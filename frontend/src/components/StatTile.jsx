export default function StatTile({ label, value, tone = 'default', hint }) {
  const valueColor = tone === 'danger' && value > 0 ? 'text-bug' : tone === 'good' ? 'text-ok' : 'text-ink';
  return (
    <div className="panel px-4 py-3">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className={`mt-1 font-display text-3xl font-bold tabular-nums ${valueColor}`}>{value ?? '—'}</p>
      {hint && <p className="text-xs text-ink-faint">{hint}</p>}
    </div>
  );
}
