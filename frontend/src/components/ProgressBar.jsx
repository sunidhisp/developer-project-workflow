export default function ProgressBar({ percent = 0, label }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-rule" role="progressbar"
      aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={`h-full rounded-full ${value === 100 ? 'bg-ok' : 'bg-cobalt'}`} style={{ width: `${value}%` }} />
    </div>
  );
}
