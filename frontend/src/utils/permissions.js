// Project-level role helpers. The backend enforces everything; these only decide
// what the UI shows.

export const isManager = (project) => project?.myRole === 'MANAGER';

/** Who may the current user assign a task to? */
export function assignableMembers(project, currentUser) {
  const members = project?.members ?? [];
  if (isManager(project)) return members;
  return members.filter((m) => m.userId === currentUser?.id);
}

export function canDeleteTask(project, task, currentUser) {
  return isManager(project) || task?.reporter?.id === currentUser?.id;
}
