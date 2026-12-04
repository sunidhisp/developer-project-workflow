import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { projectsApi } from '../api/projects';
import CreateProjectModal from '../components/CreateProjectModal';
import PageHeader from '../components/PageHeader';
import ProgressBar from '../components/ProgressBar';
import { ProjectStatusBadge, RoleBadge } from '../components/ui/Badges';
import { ApiError, EmptyState, Skeleton } from '../components/ui/Feedback';
import { PlusIcon } from '../components/ui/Icons';
import { useToast } from '../context/ToastContext';
import { useApi } from '../hooks/useApi';
import { formatDate } from '../utils/format';

function ProjectRow({ project }) {
  return (
    <li>
      <Link
        to={`/projects/${project.id}`}
        className={`grid gap-3 px-4 py-4 hover:bg-paper sm:grid-cols-[minmax(0,1fr)_180px_120px] sm:items-center ${project.archived ? 'opacity-70' : ''}`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-display text-lg font-semibold">{project.name}</span>
            <RoleBadge role={project.myRole} />
            {project.archived && <span className="chip bg-paper text-ink-soft ring-rule">Archived</span>}
          </div>
          {project.description && <p className="mt-0.5 line-clamp-1 text-sm text-ink-soft">{project.description}</p>}
          <p className="mt-1 text-xs text-ink-faint">
            {project.memberCount} {project.memberCount === 1 ? 'member' : 'members'}
            {project.endDate && `, due ${formatDate(project.endDate)}`}
          </p>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-ink-soft">
            <span>{project.completedTaskCount} of {project.taskCount} done</span>
            <span className="tabular-nums">{project.completionPercent}%</span>
          </div>
          <ProgressBar percent={project.completionPercent} label={`${project.name} completion`} />
        </div>
        <div className="sm:text-right"><ProjectStatusBadge status={project.status} /></div>
      </Link>
    </li>
  );
}

export default function ProjectsPage() {
  const [includeArchived, setIncludeArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  const fetcher = useCallback(() => projectsApi.list(includeArchived), [includeArchived]);
  const { data: projects, loading, error, reload } = useApi(fetcher);

  return (
    <>
      <PageHeader
        title="Projects"
        description="Everything you’re a member of."
        actions={
          <>
            <label className="flex items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" className="h-4 w-4 accent-cobalt" checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)} />
              Show archived
            </label>
            <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
              <PlusIcon /> New project
            </button>
          </>
        }
      />

      {error && <ApiError error={error} onRetry={reload} />}
      {loading && !projects ? (
        <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : projects?.length === 0 ? (
        <EmptyState title="No projects yet" action={<button type="button" className="btn-primary" onClick={() => setCreating(true)}>Create your first project</button>}>
          Create a project to start planning tasks and tracking bugs. You can invite teammates afterwards.
        </EmptyState>
      ) : projects && (
        <ul className="panel divide-y divide-rule overflow-hidden">
          {projects.map((p) => <ProjectRow key={p.id} project={p} />)}
        </ul>
      )}

      {creating && (
        <CreateProjectModal
          onClose={() => setCreating(false)}
          onCreated={(project) => {
            toast.success(`Created “${project.name}”`);
            navigate(`/projects/${project.id}`);
          }}
        />
      )}
    </>
  );
}
