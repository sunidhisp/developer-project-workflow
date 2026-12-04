// Turns an ActivityDto into a readable sentence, e.g.
// "Asha changed priority from MEDIUM to HIGH on 'Login page crashes'"
import { firstName } from './format';

const pretty = (value) => (value == null || value === '' ? 'none' : String(value));

export function describeActivity(activity) {
  const who = firstName(activity.actor);
  const on = activity.taskTitle ? ` on '${activity.taskTitle}'` : '';
  const task = activity.taskTitle ? `'${activity.taskTitle}'` : 'a task';
  const { oldValue, newValue } = activity;
  const change = (field) => `${who} changed ${field} from ${pretty(oldValue)} to ${pretty(newValue)}${on}`;

  switch (activity.action) {
    case 'PROJECT_CREATED': return `${who} created the project`;
    case 'PROJECT_UPDATED': return `${who} updated the project details`;
    case 'PROJECT_ARCHIVED': return `${who} archived the project`;
    case 'PROJECT_UNARCHIVED': return `${who} restored the project from the archive`;
    case 'MEMBER_ADDED': return `${who} added ${pretty(newValue)} to the project`;
    case 'MEMBER_REMOVED': return `${who} removed ${pretty(oldValue)} from the project`;
    case 'MEMBER_ROLE_CHANGED': return `${who} changed a member's role from ${pretty(oldValue)} to ${pretty(newValue)}`;
    case 'TASK_CREATED': return `${who} created ${task}`;
    case 'TASK_UPDATED':
      return activity.field ? change(activity.field) : `${who} updated ${task}`;
    case 'TASK_DELETED': return `${who} deleted ${task}`;
    case 'STATUS_CHANGED': return change('status');
    case 'ASSIGNEE_CHANGED':
      if (!newValue) return `${who} unassigned ${pretty(oldValue)}${on}`;
      return `${who} assigned ${newValue}${on}`;
    case 'PRIORITY_CHANGED': return change('priority');
    case 'SEVERITY_CHANGED': return change('severity');
    case 'DUE_DATE_CHANGED': return change('due date');
    case 'LABELS_CHANGED': return change('labels');
    case 'COMMENT_ADDED': return `${who} commented${on}`;
    case 'AI_ANALYSIS_REQUESTED': return `${who} asked the AI to analyse ${task}`;
    case 'AI_ANALYSIS_APPROVED': return `${who} approved AI suggestions${on}`;
    case 'AI_ANALYSIS_REJECTED': return `${who} rejected AI suggestions${on}`;
    default: return `${who} made a change${on}`;
  }
}
