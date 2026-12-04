import { useId } from 'react';

// Label + control + error/hint, wired up with ids for screen readers.
function useFieldIds(id) {
  const auto = useId();
  const fieldId = id ?? auto;
  return { fieldId, errorId: `${fieldId}-error`, hintId: `${fieldId}-hint` };
}

function FieldShell({ label, error, hint, fieldId, errorId, hintId, children, className = '' }) {
  return (
    <div className={className}>
      {label && <label htmlFor={fieldId} className="field-label">{label}</label>}
      {children}
      {error ? <p id={errorId} className="field-error">{error}</p>
        : hint ? <p id={hintId} className="field-hint">{hint}</p> : null}
    </div>
  );
}

function controlProps({ fieldId, errorId, hintId }, error, hint) {
  return {
    id: fieldId,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? errorId : hint ? hintId : undefined,
  };
}

export function TextField({ label, error, hint, id, className, inputClassName = '', ...props }) {
  const ids = useFieldIds(id);
  return (
    <FieldShell label={label} error={error} hint={hint} className={className} {...ids}>
      <input className={`input ${error ? 'input-error' : ''} ${inputClassName}`} {...controlProps(ids, error, hint)} {...props} />
    </FieldShell>
  );
}

export function TextArea({ label, error, hint, id, className, rows = 4, ...props }) {
  const ids = useFieldIds(id);
  return (
    <FieldShell label={label} error={error} hint={hint} className={className} {...ids}>
      <textarea rows={rows} className={`input ${error ? 'input-error' : ''}`} {...controlProps(ids, error, hint)} {...props} />
    </FieldShell>
  );
}

export function SelectField({ label, error, hint, id, className, children, ...props }) {
  const ids = useFieldIds(id);
  return (
    <FieldShell label={label} error={error} hint={hint} className={className} {...ids}>
      <select className={`input ${error ? 'input-error' : ''}`} {...controlProps(ids, error, hint)} {...props}>
        {children}
      </select>
    </FieldShell>
  );
}
