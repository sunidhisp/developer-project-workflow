import Modal from '../ui/Modal';

const ROWS = [
  ['Open command palette', ['Ctrl/⌘', 'K']],
  ['Focus search on this page', ['/']],
  ['New task (inside a project)', ['C']],
  ['Report bug (inside a project)', ['B']],
  ['Go to Dashboard', ['G', 'D']],
  ['Go to Projects', ['G', 'P']],
  ['Go to My tasks', ['G', 'M']],
  ['Show this list', ['?']],
  ['Move a card with the keyboard', ['Space', '↑ ↓ ← →', 'Space']],
];

export default function ShortcutsModal({ onClose }) {
  return (
    <Modal title="Keyboard shortcuts" onClose={onClose}>
      <dl className="divide-y divide-rule">
        {ROWS.map(([label, keys]) => (
          <div key={label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt>{label}</dt>
            <dd className="flex gap-1">{keys.map((k, i) => <kbd key={`${k}${i}`}>{k}</kbd>)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-ink-soft">Single-key shortcuts are paused while you type in a field.</p>
    </Modal>
  );
}
