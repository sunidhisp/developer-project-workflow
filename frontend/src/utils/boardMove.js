// Pure helpers for the Kanban board. Kept free of React so they are easy to test.
//
// `columns` looks like the board response: { TODO: [task], IN_PROGRESS: [...], ... }

/** Which column (status) currently holds the task with this id? */
export function findColumnOf(columns, taskId) {
  return Object.keys(columns).find((status) => columns[status].some((t) => t.id === taskId)) ?? null;
}

/**
 * Returns a NEW columns object with the task removed from wherever it was and
 * inserted into `toStatus` at `toIndex` (clamped to the column length).
 */
export function moveTask(columns, taskId, toStatus, toIndex) {
  const fromStatus = findColumnOf(columns, taskId);
  if (!fromStatus) return columns;

  const task = columns[fromStatus].find((t) => t.id === taskId);
  const next = { ...columns, [fromStatus]: columns[fromStatus].filter((t) => t.id !== taskId) };
  const target = [...(next[toStatus] ?? [])];
  const index = Math.max(0, Math.min(toIndex, target.length));
  target.splice(index, 0, { ...task, status: toStatus });
  next[toStatus] = target;
  return next;
}

/**
 * Given the target column AFTER the move, returns the neighbour ids the API expects:
 *  - beforeTaskId: card directly above the moved card (null at the top)
 *  - afterTaskId:  card directly below the moved card (null at the bottom)
 */
export function getMoveNeighbours(column, taskId) {
  const index = column.findIndex((t) => t.id === taskId);
  if (index === -1) return { beforeTaskId: null, afterTaskId: null };
  return {
    beforeTaskId: index > 0 ? column[index - 1].id : null,
    afterTaskId: index < column.length - 1 ? column[index + 1].id : null,
  };
}

/** Builds the PATCH /tasks/{id}/move body, omitting neighbours that don't exist. */
export function buildMoveRequest(columns, taskId, version) {
  const status = findColumnOf(columns, taskId);
  const { beforeTaskId, afterTaskId } = getMoveNeighbours(columns[status], taskId);
  const body = { status, version };
  if (beforeTaskId != null) body.beforeTaskId = beforeTaskId;
  if (afterTaskId != null) body.afterTaskId = afterTaskId;
  return body;
}

/** True when the task sits in the same column at the same index in both snapshots. */
export function isSamePlace(before, after, taskId) {
  const a = findColumnOf(before, taskId);
  const b = findColumnOf(after, taskId);
  if (a !== b) return false;
  return before[a].findIndex((t) => t.id === taskId) === after[b].findIndex((t) => t.id === taskId);
}
