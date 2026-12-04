import { useCallback, useState } from 'react';
import { commentsApi } from '../../api/comments';
import { useToast } from '../../context/ToastContext';
import { useApi } from '../../hooks/useApi';
import { getErrorMessage } from '../../utils/errors';
import { displayName, formatDateTime, relativeTime } from '../../utils/format';
import Avatar from '../ui/Avatar';
import { ApiError, SkeletonRows } from '../ui/Feedback';

/** Comments are rendered as plain text (React escapes them), so HTML/script in a comment is shown literally. */
export default function Comments({ taskId, canComment }) {
  const toast = useToast();
  const fetcher = useCallback(() => commentsApi.list(taskId), [taskId]);
  const { data: comments, setData, loading, error, reload } = useApi(fetcher);
  const [body, setBody] = useState('');
  const [editing, setEditing] = useState(null);
  const [editBody, setEditBody] = useState('');

  async function add(e) {
    e.preventDefault();
    if (!body.trim()) return;
    try {
      const c = await commentsApi.add(taskId, body.trim());
      setData((list) => [...(list ?? []), c]);
      setBody('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  async function saveEdit(id) {
    try {
      const c = await commentsApi.edit(id, editBody.trim());
      setData((list) => list.map((x) => (x.id === id ? c : x)));
      setEditing(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this comment?')) return;
    try {
      await commentsApi.remove(id);
      setData((list) => list.filter((x) => x.id !== id));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  return (
    <section className="panel p-5" aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="text-lg font-semibold">Comments {comments && <span className="text-ink-faint">({comments.length})</span>}</h2>
      {error && <ApiError error={error} onRetry={reload} />}
      {loading && !comments ? <div className="mt-3"><SkeletonRows rows={2} /></div> : (
        <ul className="mt-3 space-y-4">
          {comments?.map((c) => (
            <li key={c.id} className="flex gap-3">
              <Avatar user={c.author} size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-medium">{displayName(c.author)}</span>{' '}
                  <time className="text-xs text-ink-faint" dateTime={c.createdAt} title={formatDateTime(c.createdAt)}>
                    {relativeTime(c.createdAt)}{c.edited && ' (edited)'}
                  </time>
                </p>
                {editing === c.id ? (
                  <div className="mt-1">
                    <textarea className="input" rows={3} value={editBody} onChange={(e) => setEditBody(e.target.value)}
                      maxLength={5000} aria-label="Edit comment" />
                    <div className="mt-1 flex gap-2">
                      <button type="button" className="btn-primary btn-sm" disabled={!editBody.trim()} onClick={() => saveEdit(c.id)}>Save</button>
                      <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{c.body}</p>
                )}
                {editing !== c.id && (c.canEdit || c.canDelete) && (
                  <div className="mt-1 flex gap-3 text-xs">
                    {c.canEdit && <button type="button" className="text-ink-soft hover:text-cobalt" onClick={() => { setEditing(c.id); setEditBody(c.body); }}>Edit</button>}
                    {c.canDelete && <button type="button" className="text-ink-soft hover:text-bug" onClick={() => remove(c.id)}>Delete</button>}
                  </div>
                )}
              </div>
            </li>
          ))}
          {comments?.length === 0 && <li className="text-sm text-ink-soft">No comments yet.</li>}
        </ul>
      )}
      {canComment && (
        <form onSubmit={add} className="mt-4 border-t border-rule pt-4">
          <textarea className="input" rows={3} placeholder="Write a comment…" aria-label="New comment"
            value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} />
          <div className="mt-2 flex justify-end">
            <button type="submit" className="btn-primary btn-sm" disabled={!body.trim()}>Comment</button>
          </div>
        </form>
      )}
    </section>
  );
}
