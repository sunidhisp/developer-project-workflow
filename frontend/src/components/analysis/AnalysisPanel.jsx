import { useEffect, useState } from 'react';
import { analysisApi } from '../../api/analysis';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage, getStatus } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';
import { AnalysisStatusBadge, PriorityBadge, SeverityBadge } from '../ui/Badges';
import { Spinner } from '../ui/Feedback';
import { AlertIcon, CheckIcon, SparkIcon } from '../ui/Icons';

function friendlyError(err) {
  const status = getStatus(err);
  if (status === 503) return 'AI is unavailable right now — you can set severity and priority manually.';
  if (status === 429) return 'Too many analyses — try again in a minute.';
  return getErrorMessage(err);
}

/** Builds the approve request from the reviewer's checkboxes. Only accepted fields are sent. */
export function buildApproval(analysis, selection) {
  return {
    analysisId: analysis.id,
    acceptSeverity: !!selection.severity && !!analysis.suggestedSeverity,
    acceptPriority: !!selection.priority && !!analysis.suggestedPriority,
    acceptedLabels: analysis.suggestedLabels.map((l) => l.name).filter((n) => selection.labels.includes(n)),
  };
}

function SuggestionRow({ label, current, suggested, checked, onToggle, canReview }) {
  return (
    <div className="flex flex-wrap items-center gap-2 py-2">
      {canReview && (
        <input type="checkbox" className="h-4 w-4" checked={checked} onChange={onToggle} aria-label={`Accept suggested ${label}`} />
      )}
      <span className="w-20 text-sm font-medium">{label}</span>
      <span className="text-xs text-ink-soft">Current</span> {current ?? <span className="text-xs text-ink-faint">not set</span>}
      <span className="text-ink-faint" aria-hidden="true">→</span>
      <span className="text-xs text-ink-soft">Suggested</span> {suggested}
    </div>
  );
}

/**
 * AI suggestions for a bug. Everything here is visually marked as a suggestion (dashed, highlighted).
 * Nothing changes on the task until a manager approves, and they can accept fields one by one.
 */
export default function AnalysisPanel({ task, canReview, canRequest, onTaskUpdated }) {
  const toast = useToast();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const [selection, setSelection] = useState({ severity: false, priority: false, labels: [] });
  const [rejectReason, setRejectReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    analysisApi.get(task.id)
      .then((a) => active && setAnalysis(a))
      .catch((err) => active && getStatus(err) !== 404 && setError(friendlyError(err)))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [task.id]);

  useEffect(() => {
    if (analysis) {
      setSelection({
        severity: !!analysis.suggestedSeverity,
        priority: !!analysis.suggestedPriority,
        labels: analysis.suggestedLabels.map((l) => l.name),
      });
    }
  }, [analysis]);

  async function run(force) {
    setRunning(true);
    setError(null);
    try {
      setAnalysis(await analysisApi.analyze(task.id, force));
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setRunning(false);
    }
  }

  async function approve() {
    setSubmitting(true);
    try {
      const res = await analysisApi.approve(task.id, buildApproval(analysis, selection));
      setAnalysis(res.analysis);
      onTaskUpdated(res.task);
      toast.success('Accepted suggestions applied to the bug');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function reject() {
    setSubmitting(true);
    try {
      setAnalysis(await analysisApi.reject(task.id, { analysisId: analysis.id, reason: rejectReason.trim() || null }));
      toast.info('Suggestions rejected');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const pending = analysis?.status === 'PENDING_REVIEW';
  const reviewable = canReview && pending;
  const nothingSelected = analysis && !selection.severity && !selection.priority && selection.labels.length === 0;
  const toggleLabel = (name) => setSelection((s) => ({
    ...s, labels: s.labels.includes(name) ? s.labels.filter((n) => n !== name) : [...s.labels, name],
  }));

  return (
    <section className="panel p-5" aria-labelledby="ai-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="ai-heading" className="flex items-center gap-2 text-lg font-semibold">
          <SparkIcon className="text-marker-ink" /> AI triage
        </h2>
        {canRequest && (
          <button type="button" className="btn-secondary btn-sm" disabled={running} onClick={() => run(!!analysis)}>
            {running ? <Spinner label="Analysing" /> : <SparkIcon size={14} />}
            {running ? 'Analysing…' : analysis ? 'Re-analyze' : 'Analyze with AI'}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 flex items-start gap-2 rounded-md bg-bug-tint px-3 py-2 text-sm text-bug">
          <AlertIcon className="mt-0.5 shrink-0" /> {error}
        </p>
      )}

      {loading ? <div className="mt-4"><Spinner label="Loading analysis" /></div> : !analysis ? (
        <p className="mt-3 text-sm text-ink-soft">
          {canRequest ? 'Ask the AI to summarise this bug and suggest severity, priority and labels. You review everything before it is applied.'
            : 'No AI analysis yet.'}
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
            <AnalysisStatusBadge status={analysis.status} />
            {analysis.cached && <span className="chip bg-paper ring-rule">Cached result</span>}
            {analysis.model && <span>Model: {analysis.model}</span>}
            <span>{formatDateTime(analysis.createdAt)}</span>
          </div>

          <div className="suggestion p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-marker-ink">Suggestion — not applied yet</p>
            {analysis.summary && <p className="mt-1 font-medium">{analysis.summary}</p>}

            <div className="mt-3 divide-y divide-marker/40">
              <SuggestionRow label="Severity" canReview={reviewable}
                current={task.severity && <SeverityBadge severity={task.severity} />}
                suggested={<SeverityBadge severity={analysis.suggestedSeverity} />}
                checked={selection.severity} onToggle={() => setSelection((s) => ({ ...s, severity: !s.severity }))} />
              <SuggestionRow label="Priority" canReview={reviewable}
                current={<PriorityBadge priority={task.priority} />}
                suggested={<PriorityBadge priority={analysis.suggestedPriority} />}
                checked={selection.priority} onToggle={() => setSelection((s) => ({ ...s, priority: !s.priority }))} />
            </div>

            {analysis.suggestedLabels.length > 0 && (
              <fieldset className="mt-3">
                <legend className="text-sm font-medium">Labels</legend>
                <div className="mt-1 flex flex-wrap gap-2">
                  {analysis.suggestedLabels.map((l) => (
                    <label key={l.name} className={`chip cursor-pointer ring-marker ${selection.labels.includes(l.name) && reviewable ? 'bg-marker text-ink' : 'bg-sheet text-ink'}`}>
                      {reviewable && (
                        <input type="checkbox" className="sr-only" checked={selection.labels.includes(l.name)} onChange={() => toggleLabel(l.name)} />
                      )}
                      {reviewable && selection.labels.includes(l.name) && <CheckIcon size={12} />}
                      {l.name}
                      {!l.existing && <span className="rounded bg-ink px-1 text-[10px] text-sheet">new</span>}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </div>

          {analysis.suggestions.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold">Troubleshooting ideas</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                {analysis.suggestions.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          )}

          {analysis.missingInformation.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold">Missing from the report</h3>
              <ul className="mt-1 space-y-1 text-sm">
                {analysis.missingInformation.map((m, i) => (
                  <li key={i} className="flex items-center gap-2"><span className="h-3.5 w-3.5 rounded border border-ink-faint" aria-hidden="true" />{m}</li>
                ))}
              </ul>
            </div>
          )}

          {analysis.reviewedBy && (
            <p className="text-xs text-ink-soft">
              Reviewed by {analysis.reviewedBy.fullName} {analysis.acceptedFields.length > 0 && `— accepted: ${analysis.acceptedFields.join(', ')}`}
              {analysis.reviewNote && ` — “${analysis.reviewNote}”`}
            </p>
          )}

          {pending && !canReview && (
            <p className="rounded-md bg-paper px-3 py-2 text-sm text-ink-soft ring-1 ring-rule">
              A project manager must approve these suggestions before they change the bug.
            </p>
          )}

          {reviewable && (
            <div className="flex flex-col gap-2 border-t border-rule pt-4 sm:flex-row sm:items-center">
              <input className="input flex-1" placeholder="Reason for rejecting (optional)" aria-label="Reason for rejecting"
                value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} maxLength={500} />
              <button type="button" className="btn-secondary" disabled={submitting} onClick={reject}>Reject</button>
              <button type="button" className="btn-primary" disabled={submitting || nothingSelected} onClick={approve}>
                Apply selected
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
