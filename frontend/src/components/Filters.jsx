import { Field } from './Modal.jsx';

/** One row of filters. fields use the same shape as FormModal fields. */
export default function Filters({ fields, values, onChange }) {
  const set = (name) => (value) => onChange({ ...values, [name]: value });
  const active = fields.some(({ name }) => values[name]);
  return (
    <div className="filters">
      {fields.map((field) => <Field key={field.name} {...field} required={false} value={values[field.name] ?? ''} onChange={set(field.name)} />)}
      {active && <button type="button" className="button" onClick={() => onChange({})}>Clear filters</button>}
    </div>
  );
}
