/** Multi-select of project labels, rendered as toggle chips. */
export default function LabelPicker({ labels = [], selectedIds = [], onChange, disabled = false, legend = 'Labels' }) {
  const toggle = (id) =>
    onChange(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);

  return (
    <fieldset disabled={disabled}>
      <legend className="field-label">{legend}</legend>
      {labels.length === 0 ? (
        <p className="text-sm text-ink-soft">This project has no labels yet. Managers and members can add them in Settings.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {labels.map((label) => {
            const selected = selectedIds.includes(label.id);
            return (
              <button
                key={label.id}
                type="button"
                aria-pressed={selected}
                onClick={() => toggle(label.id)}
                className={`chip transition-colors disabled:cursor-not-allowed ${
                  selected ? 'bg-ink text-sheet ring-ink' : 'bg-sheet text-ink ring-rule hover:ring-ink-faint'
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: label.color }} aria-hidden="true" />
                {label.name}
              </button>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
