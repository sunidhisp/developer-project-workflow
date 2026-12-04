import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../api/admin';
import ActivityFeed from '../components/ActivityFeed';
import PageHeader from '../components/PageHeader';
import StatTile from '../components/StatTile';
import { ApiError, SkeletonRows } from '../components/ui/Feedback';
import Pagination from '../components/ui/Pagination';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useApi } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import {
  ACCOUNT_STATUS_LABELS, DEFAULT_PAGE_SIZE, GLOBAL_ROLES, GLOBAL_ROLE_LABELS,
} from '../utils/constants';
import { getErrorMessage } from '../utils/errors';
import { formatDateTime } from '../utils/format';

function UsersTable() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const query = useDebounce(q, 300);
  useEffect(() => setPage(0), [query]);

  const fetcher = useCallback(() => adminApi.listUsers({ q: query, page, size: DEFAULT_PAGE_SIZE }), [query, page]);
  const { data, setData, loading, error, reload } = useApi(fetcher);

  async function update(action, success) {
    try {
      const saved = await action();
      setData((d) => ({ ...d, content: d.content.map((u) => (u.id === saved.id ? saved : u)) }));
      toast.success(success);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  return (
    <section className="panel p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Users</h2>
        <input type="search" className="input sm:w-64" placeholder="Search users…" aria-label="Search users"
          value={q} onChange={(e) => setQ(e.target.value)} maxLength={50} />
      </div>
      {error && <ApiError error={error} onRetry={reload} />}
      {loading && !data ? <SkeletonRows /> : data && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-rule text-left text-xs uppercase tracking-wide text-ink-soft">
                <tr>
                  <th className="py-2 pr-2 font-medium">User</th>
                  <th className="px-2 py-2 font-medium">Email</th>
                  <th className="px-2 py-2 font-medium">Role</th>
                  <th className="px-2 py-2 font-medium">Status</th>
                  <th className="py-2 pl-2 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {data.content.map((u) => {
                  const self = u.id === me.id;
                  return (
                    <tr key={u.id}>
                      <td className="py-2 pr-2"><span className="font-medium">{u.fullName}</span> <span className="text-ink-faint">@{u.username}</span></td>
                      <td className="px-2 py-2 text-ink-soft">{u.email}</td>
                      <td className="px-2 py-2">
                        <select className="input w-auto py-1 text-sm" disabled={self} aria-label={`Role for ${u.username}`}
                          value={u.globalRole}
                          onChange={(e) => update(() => adminApi.changeRole(u.id, e.target.value), `Role updated for @${u.username}`)}>
                          {GLOBAL_ROLES.map((r) => <option key={r} value={r}>{GLOBAL_ROLE_LABELS[r]}</option>)}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <button type="button" disabled={self}
                          className={`btn-sm ${u.status === 'ACTIVE' ? 'btn-secondary' : 'btn-danger'}`}
                          title={self ? 'You cannot suspend yourself' : undefined}
                          onClick={() => update(
                            () => adminApi.changeStatus(u.id, u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'),
                            `@${u.username} ${u.status === 'ACTIVE' ? 'suspended' : 'reactivated'}`,
                          )}>
                          {ACCOUNT_STATUS_LABELS[u.status]} · {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                      <td className="py-2 pl-2 text-xs text-ink-soft">{formatDateTime(u.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} totalElements={data.totalElements} onChange={setPage} />
        </>
      )}
    </section>
  );
}

function PlatformActivity() {
  const [page, setPage] = useState(0);
  const fetcher = useCallback(() => adminApi.activity({ page, size: DEFAULT_PAGE_SIZE }), [page]);
  const { data, error, reload } = useApi(fetcher);
  return (
    <section className="panel px-5 pt-5">
      <h2 className="text-lg font-semibold">Platform activity</h2>
      {error && <ApiError error={error} onRetry={reload} />}
      {data && (
        <>
          <ActivityFeed items={data.content} showProject />
          <div className="pb-4"><Pagination page={data.page} totalPages={data.totalPages} totalElements={data.totalElements} onChange={setPage} /></div>
        </>
      )}
    </section>
  );
}

export default function AdminPage() {
  const statsFetcher = useCallback(() => adminApi.stats(), []);
  const { data: stats } = useApi(statsFetcher);
  return (
    <div>
      <PageHeader title="Administration" description="Manage accounts and watch platform activity." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-6">
        <StatTile label="Users" value={stats?.totalUsers ?? '–'} />
        <StatTile label="Active" value={stats?.activeUsers ?? '–'} />
        <StatTile label="Suspended" value={stats?.suspendedUsers ?? '–'} tone="danger" />
        <StatTile label="Projects" value={stats?.totalProjects ?? '–'} />
        <StatTile label="Tasks" value={stats?.totalTasks ?? '–'} />
        <StatTile label="AI analyses (7d)" value={stats?.aiAnalysesLast7Days ?? '–'} />
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <UsersTable />
        <PlatformActivity />
      </div>
    </div>
  );
}
