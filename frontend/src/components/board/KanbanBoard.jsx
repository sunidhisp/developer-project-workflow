import { useState } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCorners, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { tasksApi } from '../../api/tasks';
import { useToast } from '../../context/ToastContext';
import { STATUS_DOT, STATUS_LABELS, TASK_STATUSES } from '../../utils/constants';
import { buildMoveRequest, findColumnOf, isSamePlace, moveTask } from '../../utils/boardMove';
import { getStatus } from '../../utils/errors';
import TaskCard from './TaskCard';

function SortableCard({ task, disabled, onMove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id, disabled });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`touch-none ${isDragging ? 'opacity-40' : ''}`}
      {...attributes}
      {...listeners}
      aria-roledescription="Draggable task card"
    >
      <TaskCard task={task} onMove={disabled ? undefined : onMove} />
    </li>
  );
}

function Column({ status, tasks, disabled, onMove }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section className="flex w-[85vw] shrink-0 flex-col sm:w-72 lg:w-auto lg:min-w-0 lg:flex-1" aria-label={`${STATUS_LABELS[status]} column`}>
      <header className="mb-2 flex items-center gap-2 px-1">
        <span className={`h-2 w-2 rounded-full ${STATUS_DOT[status]}`} aria-hidden="true" />
        <h3 className="text-sm font-bold">{STATUS_LABELS[status]}</h3>
        <span className="ml-auto rounded-full bg-sheet px-2 text-xs tabular-nums text-ink-soft ring-1 ring-rule" aria-label={`${tasks.length} tasks`}>{tasks.length}</span>
      </header>
      <SortableContext id={status} items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <ul
          ref={setNodeRef}
          className={`flex min-h-[8rem] flex-1 flex-col gap-[var(--col-gap)] rounded-2xl p-2 transition-colors ${isOver ? 'bg-cobalt-tint' : 'bg-ink/[0.04]'}`}
        >
          {tasks.map((t) => <SortableCard key={t.id} task={t} disabled={disabled} onMove={onMove} />)}
          {tasks.length === 0 && <li className="py-6 text-center text-xs text-ink-faint">Drop cards here</li>}
        </ul>
      </SortableContext>
    </section>
  );
}

/**
 * Optimistic drag-and-drop. The card moves instantly; the server is told the new neighbours;
 * if the server says no (409 = someone else changed it), we roll back and reload the board.
 */
export default function KanbanBoard({ columns, setColumns, onReload, readOnly = false }) {
  const toast = useToast();
  const [activeId, setActiveId] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const isColumnId = (id) => TASK_STATUSES.includes(id);
  const containerOf = (id) => (isColumnId(id) ? id : findColumnOf(columns, id));
  const activeTask = activeId ? Object.values(columns).flat().find((t) => t.id === activeId) : null;

  function handleDragStart({ active }) {
    setActiveId(active.id);
    setSnapshot(columns);
  }

  // Moving across columns while dragging, so the target column opens a gap.
  function handleDragOver({ active, over }) {
    if (!over) return;
    const from = containerOf(active.id);
    const to = containerOf(over.id);
    if (!from || !to || from === to) return;
    const index = isColumnId(over.id) ? columns[to].length : columns[to].findIndex((t) => t.id === over.id);
    setColumns((current) => moveTask(current, active.id, to, index < 0 ? current[to].length : index));
  }

  // Menu-based move ("Move to…"): same optimistic update + rollback as dragging, card goes to the end.
  async function moveViaMenu(task, status) {
    const before = columns;
    const next = moveTask(columns, task.id, status, (columns[status] ?? []).length);
    setColumns(next);
    try {
      const saved = await tasksApi.move(task.id, buildMoveRequest(next, task.id, task.version));
      setColumns((current) => {
        const col = findColumnOf(current, saved.id);
        return col ? { ...current, [col]: current[col].map((t) => (t.id === saved.id ? saved : t)) } : current;
      });
      toast.success(`Moved to ${STATUS_LABELS[status]}`);
    } catch (err) {
      setColumns(before);
      toast.error(getStatus(err) === 409
        ? 'Someone else changed this card — board reloaded.'
        : 'Could not move the card. Board reloaded.');
      onReload();
    }
  }

  async function handleDragEnd({ active, over }) {
    setActiveId(null);
    const before = snapshot;
    setSnapshot(null);
    if (!over || !before) {
      if (before) setColumns(before);
      return;
    }

    let next = columns;
    const column = containerOf(active.id);
    if (!isColumnId(over.id) && containerOf(over.id) === column) {
      const oldIndex = next[column].findIndex((t) => t.id === active.id);
      const newIndex = next[column].findIndex((t) => t.id === over.id);
      if (oldIndex !== newIndex) next = { ...next, [column]: arrayMove(next[column], oldIndex, newIndex) };
    }
    if (isSamePlace(before, next, active.id)) {
      setColumns(before);
      return;
    }
    setColumns(next);

    const task = Object.values(before).flat().find((t) => t.id === active.id);
    try {
      const saved = await tasksApi.move(active.id, buildMoveRequest(next, active.id, task.version));
      setColumns((current) => {
        const status = findColumnOf(current, saved.id);
        return status ? { ...current, [status]: current[status].map((t) => (t.id === saved.id ? saved : t)) } : current;
      });
    } catch (err) {
      setColumns(before);
      toast.error(getStatus(err) === 409
        ? 'Someone else changed this card — board reloaded.'
        : 'Could not move the card. Board reloaded.');
      onReload();
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => { if (snapshot) setColumns(snapshot); setActiveId(null); setSnapshot(null); }}
    >
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 lg:mx-0 lg:px-0">
        {TASK_STATUSES.map((s) => <Column key={s} status={s} tasks={columns[s] ?? []} disabled={readOnly} onMove={moveViaMenu} />)}
      </div>
      <DragOverlay>{activeTask ? <TaskCard task={activeTask} dragging /> : null}</DragOverlay>
    </DndContext>
  );
}
