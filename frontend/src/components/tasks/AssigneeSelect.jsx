import { assignableMembers, isManager } from '../../utils/permissions';
import { displayName } from '../../utils/format';
import { SelectField } from '../ui/Field';

/**
 * Managers can pick any project member. Members can only pick themselves or nobody,
 * and can't touch a task that is assigned to someone else.
 */
export default function AssigneeSelect({ project, currentUser, value, onChange, currentAssignee, disabled, error }) {
  const options = assignableMembers(project, currentUser);
  const manager = isManager(project);
  const lockedByOther = !manager && currentAssignee && currentAssignee.id !== currentUser?.id;

  return (
    <SelectField
      label="Assignee"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      disabled={disabled || lockedByOther}
      error={error}
      hint={lockedByOther ? 'Only a manager can reassign this task.' : !manager ? 'You can assign yourself or leave it open.' : undefined}
    >
      <option value="">Unassigned</option>
      {lockedByOther && <option value={currentAssignee.id}>{displayName(currentAssignee)}</option>}
      {options.map((m) => (
        <option key={m.userId} value={m.userId}>
          {displayName(m)}{m.userId === currentUser?.id ? ' (me)' : ''}
        </option>
      ))}
    </SelectField>
  );
}
