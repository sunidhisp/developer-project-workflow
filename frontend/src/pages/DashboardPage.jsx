import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { dashboardApi } from '../api/dashboard';
import { projectsApi } from '../api/projects';
import PageHeader from '../components/PageHeader';
import ProgressBar from '../components/ProgressBar';
import StatTile from '../components/StatTile';
import { ApiError, EmptyState, Skeleton } from '../components/ui/Feedback';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import { CHART_COLORS, PRIORITIES, PRIORITY_LABELS, STATUS_LABELS, TASK_STATUSES } from '../utils/constants';
import { displayName, firstName } from '../utils/format';

const axisProps = { tick: { fill: 'rgb(var(--c-ink-soft))', fontSize: 12 }, axisLine: false, tickLine: false };
const tooltipStyle = { contentStyle: { borderRadius: 12, border: '1px solid rgb(var(--c-rule))', background: 'rgb(var(--c-sheet))', color: 'rgb(var(--c-ink))', fontSize: 13 }, cursor: { fill: 'rgb(var(--c-ink) / 0.06)' } };

function ChartCard({ title, children, empty }) {
  return (
    <section className="panel p-4">
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      {empty ? <p className="py-10 text-center text-sm text-ink-soft">No tasks yet.</p> : children}
    </section>
  );
}

// A single-series bar chart: count per category (status or priority).
function CountChart({ data }) {
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="rgb(var(--c-rule))" />
          <XAxis dataKey="name" {...axisProps} />
          <YAxis allowDecimals={false} {...axisProps} />
          <Tooltip {...tooltipStyle} />
          <Bar dataKey="count" name="Tasks" fill={CHART_COLORS.single} radius={[4, 4, 0, 0]} maxBarSize={44} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [projectId, setProjectId] = useState('');
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    projectsApi.list(false).then(setProjects).catch(() => setProjects([]));
  }, []);

  const fetcher = useCallback(() => dashboardApi.summary(projectId || undefined), [projectId]);
  const { data, loading, error, reload } = useApi(fetcher);

  const statusData = TASK_STATUSES.map((s) => ({ name: STATUS_LABELS[s], count: data?.tasksByStatus?.[s] ?? 0 }));
  const priorityData = PRIORITIES.map((p) => ({ name: PRIORITY_LABELS[p], count: data?.tasksByPriority?.[p] ?? 0 }));
  const workload = (data?.workload ?? []).map((w) => ({
    name: firstName(w), fullName: displayName(w), open: w.open, inProgress: w.inProgress, completed: w.completed,
  }));
  const noTasks = !data || data.totalTasks === 0;

  return (
    <>
      <PageHeader
        title={`Hello, ${firstName(user)}`}
        description="Where your projects stand today."
        actions={
          <div className="w-full sm:w-64">
            <label htmlFor="dash-project" className="sr-only">Filter by project</label>
            <select id="dash-project" className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">All my projects</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        }
      />

      {error && <ApiError error={error} onRetry={reload} />}

      {loading && !data ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-20" />)}
        </div>
      ) : data && (
        <div className={`space-y-6 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatTile label="Projects" value={data.totalProjects} />
            <StatTile label="Active projects" value={data.activeProjects} />
            <StatTile label="Tasks" value={data.totalTasks} />
            <StatTile label="Completed" value={data.completedTasks} tone="good" />
            <StatTile label="Pending" value={data.pendingTasks} />
            <StatTile label="Overdue" value={data.overdueTasks} tone="danger" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Tasks by status" empty={noTasks}><CountChart data={statusData} /></ChartCard>
            <ChartCard title="Tasks by priority" empty={noTasks}><CountChart data={priorityData} /></ChartCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-5">
            <section className="panel p-4 lg:col-span-3">
              <h2 className="mb-3 text-base font-semibold">Developer workload</h2>
              {workload.length === 0 ? (
                <p className="py-10 text-center text-sm text-ink-soft">Nobody has assigned tasks yet.</p>
              ) : (
                <div style={{ height: Math.max(180, workload.length * 44 + 60) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={workload} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }} barCategoryGap={10}>
                      <CartesianGrid horizontal={false} stroke="rgb(var(--c-rule))" />
                      <XAxis type="number" allowDecimals={false} {...axisProps} />
                      <YAxis type="category" dataKey="name" width={80} {...axisProps} />
                      <Tooltip {...tooltipStyle} labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName} />
                      <Legend iconType="circle" wrapperStyle={{ fontSize: 13, color: 'rgb(var(--c-ink-soft))' }} />
                      <Bar dataKey="open" name="Open" stackId="w" fill={CHART_COLORS.open} stroke="rgb(var(--c-sheet))" strokeWidth={2} />
                      <Bar dataKey="inProgress" name="In progress" stackId="w" fill={CHART_COLORS.inProgress} stroke="rgb(var(--c-sheet))" strokeWidth={2} />
                      <Bar dataKey="completed" name="Completed" stackId="w" fill={CHART_COLORS.completed} stroke="rgb(var(--c-sheet))" strokeWidth={2} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="panel p-4 lg:col-span-2">
              <h2 className="mb-3 text-base font-semibold">Project completion</h2>
              {(data.projectCompletion ?? []).length === 0 ? (
                <EmptyState title="No projects yet" action={<Link to="/projects" className="btn-primary">Create a project</Link>} />
              ) : (
                <ul className="space-y-4">
                  {data.projectCompletion.map((p) => (
                    <li key={p.projectId}>
                      <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                        <Link to={`/projects/${p.projectId}`} className="truncate font-medium hover:text-cobalt">{p.name}</Link>
                        <span className="shrink-0 tabular-nums text-ink-soft">{p.completionPercent}% ({p.completed} of {p.total})</span>
                      </div>
                      <ProgressBar percent={p.completionPercent} label={`${p.name} completion`} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  );
}
