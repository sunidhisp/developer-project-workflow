import { describe, expect, it } from 'vitest';
import { assignableMembers, canDeleteTask, isManager } from './permissions';

const members = [{ userId: 1, username: 'pm' }, { userId: 2, username: 'dev' }];

describe('role-based UI rules', () => {
  it('managers can assign anyone, members only themselves', () => {
    expect(assignableMembers({ myRole: 'MANAGER', members }, { id: 1 })).toHaveLength(2);
    expect(assignableMembers({ myRole: 'MEMBER', members }, { id: 2 })).toEqual([members[1]]);
  });

  it('only managers and reporters may delete', () => {
    const task = { reporter: { id: 2 } };
    expect(canDeleteTask({ myRole: 'MEMBER' }, task, { id: 2 })).toBe(true);
    expect(canDeleteTask({ myRole: 'MEMBER' }, task, { id: 3 })).toBe(false);
    expect(canDeleteTask({ myRole: 'MANAGER' }, task, { id: 3 })).toBe(true);
  });

  it('admin viewers (no project role) are not managers', () => {
    expect(isManager({ myRole: null })).toBe(false);
  });
});
