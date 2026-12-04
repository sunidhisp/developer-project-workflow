import { displayName, initials } from '../../utils/format';

// Deterministic colour per user id so the same person always looks the same.
const TONES = ['bg-cobalt text-on-cobalt', 'bg-info text-sheet', 'bg-warn text-sheet',
  'bg-marker text-sheet', 'bg-neutral-ink text-sheet', 'bg-bug text-sheet'];

export default function Avatar({ user, size = 'sm' }) {
  const dims = size === 'lg' ? 'h-10 w-10 text-sm' : size === 'md' ? 'h-8 w-8 text-xs' : 'h-6 w-6 text-[10px]';
  if (!user) {
    return (
      <span className={`inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-ink-faint text-ink-faint ${dims}`} title="Unassigned">
        <span className="sr-only">Unassigned</span>–
      </span>
    );
  }
  const tone = TONES[(user.id ?? user.userId ?? 0) % TONES.length];
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${tone} ${dims}`} title={displayName(user)}>
      <span aria-hidden="true">{initials(displayName(user))}</span>
      <span className="sr-only">{displayName(user)}</span>
    </span>
  );
}
