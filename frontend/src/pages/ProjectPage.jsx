import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import ActivityTab from '../components/project/ActivityTab';
import BoardTab from '../components/project/BoardTab';
import ListTab from '../components/project/ListTab';
import SettingsTab from '../components/project/SettingsTab';
import PageHeader from '../components/PageHeader';
import TaskFormModal from '../components/tasks/TaskFormModal';
import { ProjectStatusBadge, RoleBadge } from '../components/ui/Badges';
import { ApiError, Skeleton } from '../components/ui/Feedback';
import { BugIcon, PlusIcon } from '../components/ui/Icons';
import { NEW_TASK_EVENT } from '../hooks/useHotkeys';
import { useProject } from '../hooks/useProject';
import { getStatus } from '../utils/errors';
import NotFoundPage from './NotFoundPage';

const TABS = [
  { id: 'board', label: 'Board' },
  { id: 'list', label: 'List' },
  { id: 'activity', label: 'Activity' },
  { id: 'settings', label: 'Settings' },
];

export default function ProjectPage() {
  const { projectId, tab = 'board' } = useParams();
  const navigate = useNavigate();
  const { project, setProject, loading, error, reload } = useProject(projectId);
  const [modalType, setModalType] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const canCreate = !!project?.myRole && !project?.archived;

  // "c" / "b" shortcuts and the command palette ask the page to open the create dialog.
  useEffect(() => {
    if (!canCreate) return undefined;
    const open = (e) => setModalType(e.detail === 'BUG' ? 'BUG' : 'TASK');
    window.addEventListener(NEW_TASK_EVENT, open);
    return () => window.removeEventListener(NEW_TASK_EVENT, open);
  }, [canCreate]);

  if (error && getStatus(error) === 404) return <NotFoundPage />;
  if (error) return <ApiError error={error} onRetry={reload} />;
  if (loading && !project) return <div className="space-y-4"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-96" /></div>;
  if (!project) return null;

  const canWrite = !!project.myRole && !project.archived;
  const activeTab = TABS.some((t) => t.id === tab) ? tab : 'board';

  return (
    <div>
      <PageHeader
        title={project.name}
        description={project.description}
        actions={canWrite && (
          <>
            <button type="button" className="btn-secondary" onClick={() => setModalType('BUG')} title="Shortcut: B">
              <BugIcon /> Report bug
            </button>
            <button type="button" className="btn-primary" onClick={() => setModalType('TASK')} title="Shortcut: C">
              <PlusIcon /> New task
            </button>
          </>
        )}
      >
        <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
          <Link to="/projects" className="text-ink-soft hover:text-cobalt">Projects</Link>
          <span className="text-ink-faint">/</span>
          <ProjectStatusBadge status={project.status} />
          <RoleBadge role={project.myRole} />
          {project.archived && <span className="chip bg-paper text-ink-soft ring-rule">Archived</span>}
        </div>
      </PageHeader>

      <nav className="segmented mb-6 max-w-full overflow-x-auto" aria-label="Project sections">
        {TABS.map((t) => (
          <NavLink
            key={t.id}
            to={`/projects/${project.id}/${t.id}`}
            className="segmented-item"
            aria-current={activeTab === t.id ? 'page' : undefined}
          >
            {t.label}
          </NavLink>
        ))}
      </nav>

      {activeTab === 'board' && <BoardTab project={project} refreshKey={refreshKey} />}
      {activeTab === 'list' && <ListTab project={project} refreshKey={refreshKey} />}
      {activeTab === 'activity' && <ActivityTab project={project} />}
      {activeTab === 'settings' && <SettingsTab project={project} setProject={setProject} reload={reload} />}

      {modalType && (
        <TaskFormModal
          project={project}
          initialType={modalType}
          onClose={() => setModalType(null)}
          onCreated={(task) => {
            setModalType(null);
            setRefreshKey((k) => k + 1);
            if (task.type === 'BUG') navigate(`/tasks/${task.id}`);
          }}
        />
      )}
    </div>
  );
}
