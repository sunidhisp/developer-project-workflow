import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { STATUS_LABELS, TASK_STATUSES } from '../../utils/constants';
import { formatShortDate } from '../../utils/format';
import Avatar from '../ui/Avatar';
import { LabelChip, PriorityBadge, SeverityBadge, TypeIcon } from '../ui/Badges';
import { CalendarIcon, CheckIcon, CommentIcon, CopyIcon, MoreIcon, SparkIcon } from '../ui/Icons';

/** Per-card actions: move to another column without dragging, and copy a link. */
function CardMenu({ task, onMove }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const toast = useToast();

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  // Keep keys inside the menu: the card itself starts a keyboard drag on Space/Enter.
  const stop = (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') setOpen(false);
  };

  const copyLink = async () => {
    setOpen(false);
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/tasks/${task.id}`);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy the link');
    }
  };

  return (
    <div className="relative" ref={ref} onKeyDown={stop} onPointerDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="btn-ghost h-8 w-8 min-h-0 p-0"
        aria-label={`Actions for ${task.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreIcon />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-48 overflow-hidden rounded-xl border border-rule bg-sheet py-1 shadow-lift">
          {onMove && (
            <>
              <p className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-ink-soft">Move to</p>
              {TASK_STATUSES.map((s) => (
                <button
                  key={s}
                  role="menuitem"
                  type="button"
                  disabled={s === task.status}
                  onClick={() => { setOpen(false); onMove(task, s); }}
                  className="flex min-h-[40px] w-full items-center justify-between px-3 text-left text-sm hover:bg-paper disabled:text-ink-faint"
                >
                  {STATUS_LABELS[s]} {s === task.status && <CheckIcon size={14} />}
                </button>
              ))}
              <div className="my-1 border-t border-rule" />
            </>
          )}
          <button role="menuitem" type="button" onClick={copyLink} className="flex min-h-[40px] w-full items-center gap-2 px-3 text-left text-sm hover:bg-paper">
            <CopyIcon /> Copy link
          </button>
        </div>
      )}
    </div>
  );
}

/** Kanban card. Drag logic lives in KanbanBoard; `onMove` powers the menu (omit when read-only). */
export default function TaskCard({ task, dragging = false, onMove }) {
  const isBug = task.type === 'BUG';
  return (
    <article
      className={`card-pad rounded-xl border bg-sheet text-left shadow-card ${isBug ? 'border-rule border-l-[3px] border-l-bug' : 'border-rule'} ${
        dragging ? 'rotate-1 shadow-lift' : ''
      }`}
    >
      <div className="flex items-start gap-1">
        <TypeIcon type={task.type} className="mt-0.5" />
        <Link
          to={`/tasks/${task.id}`}
          className="flex-1 text-sm font-medium leading-snug hover:text-cobalt"
          onClick={(e) => dragging && e.preventDefault()}
        >
          {task.title}
        </Link>
        {!dragging && <CardMenu task={task} onMove={onMove} />}
      </div>

      <div className="mt-[var(--card-gap)] flex flex-wrap items-center gap-1.5">
        <PriorityBadge priority={task.priority} />
        {isBug && <SeverityBadge severity={task.severity} />}
        {task.latestAnalysisStatus === 'PENDING_REVIEW' && (
          <span className="chip bg-marker-tint text-marker-ink ring-marker/40" title="AI suggestions waiting for review">
            <SparkIcon size={12} /> Review
          </span>
        )}
      </div>

      {task.labels?.length > 0 && (
        <div className="mt-[var(--card-gap)] flex flex-wrap gap-1">
          {task.labels.map((l) => <LabelChip key={l.id} label={l} />)}
        </div>
      )}

      <div className="mt-[var(--card-gap)] flex items-center justify-between text-xs text-ink-soft">
        <div className="flex items-center gap-3">
          {task.dueDate && (
            <span className={`flex items-center gap-1 ${task.overdue ? 'font-semibold text-bug' : ''}`}
              title={task.overdue ? 'Overdue' : 'Due date'}>
              <CalendarIcon size={12} /> {formatShortDate(task.dueDate)}
              {task.overdue && <span className="sr-only">(overdue)</span>}
            </span>
          )}
          {task.commentCount > 0 && (
            <span className="flex items-center gap-1" title={`${task.commentCount} comments`}>
              <CommentIcon size={12} /> {task.commentCount}
            </span>
          )}
        </div>
        <Avatar user={task.assignee} />
      </div>
    </article>
  );
}
