import { getErrorMessage } from '../../utils/errors';

export function Spinner({ label = 'Loading', className = '' }) {
  return (
    <span role="status" className={`inline-flex items-center gap-2 text-sm text-ink-soft ${className}`}>
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-rule border-t-cobalt motion-reduce:animate-none" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`skeleton rounded-md bg-rule/70 ${className}`} aria-hidden="true" />;
}

export function SkeletonRows({ rows = 5 }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-10" />)}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-rule px-6 py-12 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-ink-soft">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Shows an API error: the server message plus any field errors as a list. */
export function ApiError({ error, onRetry }) {
  if (!error) return null;
  const fieldErrors = error.response?.data?.fieldErrors ?? {};
  const entries = Object.entries(fieldErrors);
  return (
    <div role="alert" className="rounded-md border border-bug/30 bg-bug-tint px-4 py-3 text-sm text-bug">
      <p className="font-medium">{getErrorMessage(error)}</p>
      {entries.length > 0 && (
        <ul className="mt-1 list-disc pl-5">
          {entries.map(([field, msg]) => <li key={field}><span className="font-medium">{field}</span>: {msg}</li>)}
        </ul>
      )}
      {onRetry && <button type="button" className="mt-2 underline" onClick={onRetry}>Try again</button>}
    </div>
  );
}
