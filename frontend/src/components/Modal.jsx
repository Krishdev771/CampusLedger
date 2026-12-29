import { useEffect, useRef, useState } from 'react';
import { useAction } from '../hooks/useAction.js';
import { ErrorNotice } from './Feedback.jsx';

/** Native dialog: the browser handles focus, Escape and the backdrop. */
export function Modal({ title, onClose, children, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className={wide ? 'modal wide' : 'modal'} aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="modal-header">
        <h2>{title}</h2>
        <button type="button" className="button small" onClick={onClose}>Close</button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}

export function ConfirmModal({ title, children, confirmLabel, danger = false, onConfirm, onClose }) {
  const { run, busy, error } = useAction();
  return (
    <Modal title={title} onClose={onClose}>
      {children}
      <ErrorNotice error={error} />
      <div className="form-actions">
        <button type="button" className="button" onClick={onClose}>Go back</button>
        <button type="button" className={`button ${danger ? 'danger' : 'primary'}`} disabled={busy}
          onClick={async () => { if (await run(onConfirm)) onClose(); }}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/** fields: [{ name, label, type, options, required, hint, disabled, ...inputProps }] */
export function FormModal({ title, fields, initial = {}, submitLabel = 'Save', onSubmit, onClose, children }) {
  const [values, setValues] = useState(() => Object.fromEntries(
    fields.map(({ name, type }) => [name, initial[name] ?? (type === 'checkbox' ? false : '')]),
  ));
  const { run, busy, error } = useAction();
  const submit = async (event) => {
    event.preventDefault();
    if (await run(() => onSubmit(values))) onClose();
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        {children}
        <div className="form-grid">
          {fields.map((field) => (
            <Field key={field.name} {...field} value={values[field.name]}
              onChange={(value) => setValues((previous) => ({ ...previous, [field.name]: value }))} />
          ))}
        </div>
        <ErrorNotice error={error} />
        <div className="form-actions">
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button className="button primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        </div>
      </form>
    </Modal>
  );
}

export function Field({ label, type = 'text', options, value, onChange, required = true, hint, name, ...rest }) {
  if (type === 'checkbox') {
    return (
      <label className="field checkbox">
        <input type="checkbox" name={name} checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} {...rest} />
        <span>{label}</span>
      </label>
    );
  }
  return (
    <label className="field">
      <span>{label}</span>
      {type === 'select' ? (
        <select name={name} value={value} required={required} onChange={(event) => onChange(event.target.value)} {...rest}>
          <option value="">{required ? 'Select…' : 'All'}</option>
          {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select>
      ) : (
        <input name={name} type={type} value={value} required={required} onChange={(event) => onChange(event.target.value)} {...rest} />
      )}
      {hint && <small>{hint}</small>}
    </label>
  );
}
