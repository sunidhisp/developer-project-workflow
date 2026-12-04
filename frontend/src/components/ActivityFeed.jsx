import { describeActivity } from '../utils/activity';
import { formatDateTime, relativeTime } from '../utils/format';
import Avatar from './ui/Avatar';
import { EmptyState } from './ui/Feedback';

/** A list of ActivityDto rendered as readable sentences (React escapes all text — no HTML injection). */
export default function ActivityFeed({ items, showProject = false }) {
  if (!items?.length) return <EmptyState title="No activity yet">Changes to tasks and the project will appear here.</EmptyState>;
  return (
    <ol className="divide-y divide-rule">
      {items.map((a) => (
        <li key={a.id} className="flex items-start gap-3 py-3">
          <Avatar user={a.actor} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-sm">{describeActivity(a)}</p>
            <p className="mt-0.5 text-xs text-ink-faint">
              <time dateTime={a.createdAt} title={formatDateTime(a.createdAt)}>{relativeTime(a.createdAt)}</time>
              {showProject && a.projectId && <> · project #{a.projectId}</>}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
