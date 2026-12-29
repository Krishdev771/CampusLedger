import { useEffect, useId, useRef, useState } from 'react';
import { useAction } from '../hooks/useAction.js';
import { ErrorNotice } from './Feedback.jsx';
import Icon from './Icon.jsx';
import { useToast } from './Toast.jsx';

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
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}

/** `success` is confirmed in a short message after the dialog closes. */
export function ConfirmModal({ title, children, confirmLabel, danger = false, success, onConfirm, onClose }) {
  const { run, busy, error } = useAction();
  const toast = useToast();
  return (
    <Modal title={title} onClose={onClose}>
      {children}
      <ErrorNotice error={error} />
      <div className="form-actions">
        <button type="button" className="button" onClick={onClose}>Go back</button>
        <button type="button" className={`button ${danger ? 'danger' : 'primary'}`} disabled={busy}
          onClick={async () => {
            if (!await run(onConfirm)) return;
            onClose();
            if (success) toast(success);
          }}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/** fields: [{ name, label, type, options, required, hint, disabled, ...inputProps }] */
export function FormModal({ title, fields, initial = {}, submitLabel = 'Save', success, onSubmit, onClose, children }) {
  const [values, setValues] = useState(() => Object.fromEntries(
    fields.map(({ name, type }) => [name, initial[name] ?? (type === 'checkbox' ? false : '')]),
  ));
  const { run, busy, error } = useAction();
  const toast = useToast();
  const submit = async (event) => {
    event.preventDefault();
    if (!await run(() => onSubmit(values))) return;
    onClose();
    if (success) toast(success);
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
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  if (type === 'checkbox') {
    return (
      <label className="field checkbox">
        <input type="checkbox" name={name} checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} {...rest} />
        <span>{label}</span>
      </label>
    );
  }
  const common = {
    id, name, value, required, 'aria-describedby': hint ? `${id}-hint` : undefined, onChange: (event) => onChange(event.target.value), ...rest,
  };
  return (
    <div className={`field field-${type}`}>
      <label htmlFor={id}>{label}</label>
      {type === 'select' ? (
        <select {...common}>
          <option value="">{required ? 'Select…' : 'All'}</option>
          {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select>
      ) : (
        <span className="control">
          <input type={revealed ? 'text' : type} {...common} />
          {type === 'password' && (
            <button type="button" className="icon-button" aria-label={revealed ? 'Hide password' : 'Show password'} aria-pressed={revealed} onClick={() => setRevealed(!revealed)}>
              <Icon name="eye" size={18} />
            </button>
          )}
        </span>
      )}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
