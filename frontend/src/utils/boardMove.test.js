import { describe, expect, it } from 'vitest';
import { buildMoveRequest, getMoveNeighbours, isSamePlace, moveTask } from './boardMove';

const t = (id) => ({ id, version: 0 });
const board = () => ({ TODO: [t(1), t(2), t(3)], IN_PROGRESS: [t(4)], IN_REVIEW: [], DONE: [] });

describe('board move helpers', () => {
  it('dropping at the top sends only afterTaskId', () => {
    const next = moveTask(board(), 3, 'TODO', 0);
    expect(next.TODO.map((x) => x.id)).toEqual([3, 1, 2]);
    expect(buildMoveRequest(next, 3, 7)).toEqual({ status: 'TODO', version: 7, afterTaskId: 1 });
  });

  it('dropping at the bottom sends only beforeTaskId', () => {
    const next = moveTask(board(), 1, 'TODO', 99);
    expect(next.TODO.map((x) => x.id)).toEqual([2, 3, 1]);
    expect(buildMoveRequest(next, 1, 0)).toEqual({ status: 'TODO', version: 0, beforeTaskId: 3 });
  });

  it('dropping into an empty column sends no neighbours', () => {
    const next = moveTask(board(), 2, 'DONE', 0);
    expect(next.TODO.map((x) => x.id)).toEqual([1, 3]);
    expect(next.DONE[0]).toMatchObject({ id: 2, status: 'DONE' });
    expect(buildMoveRequest(next, 2, 1)).toEqual({ status: 'DONE', version: 1 });
  });

  it('dropping between two cards sends both neighbours', () => {
    const next = moveTask(board(), 4, 'TODO', 1);
    expect(getMoveNeighbours(next.TODO, 4)).toEqual({ beforeTaskId: 1, afterTaskId: 2 });
  });

  it('detects a drop back in the same place', () => {
    const b = board();
    expect(isSamePlace(b, moveTask(b, 2, 'TODO', 1), 2)).toBe(true);
    expect(isSamePlace(b, moveTask(b, 2, 'TODO', 0), 2)).toBe(false);
  });

  it('does not mutate the original board', () => {
    const b = board();
    moveTask(b, 1, 'DONE', 0);
    expect(b.TODO).toHaveLength(3);
  });
});
