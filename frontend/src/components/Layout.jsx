// Small building blocks used on every page.
import Icon from './Icon.jsx';

export function PageHeader({ title, description, children }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}

export function Card({ title, description, actions, children, flush = false }) {
  return (
    <section className="card">
      {(title || actions) && (
        <div className="card-header">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          {actions && <div className="actions">{actions}</div>}
        </div>
      )}
      <div className={flush ? 'card-flush' : 'card-body'}>{children}</div>
    </section>
  );
}

/** A row of figures: [{ label, value, note, icon, tone }]. */
export function Figures({ items }) {
  return (
    <dl className="figures">
      {items.map(({ label, value, note, icon, tone = 'navy' }) => (
        <div key={label} className="figure">
          {icon && <span className={`figure-icon tone-${tone}`}><Icon name={icon} /></span>}
          <dt>{label}</dt>
          <dd>{value}</dd>
          {note && <dd className="figure-note">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Tabs({ items, value, onChange, segmented = false }) {
  return (
    <div className={segmented ? 'tabs segmented' : 'tabs'} role="tablist">
      {items.map(([key, label, icon]) => (
        <button key={key} type="button" role="tab" aria-selected={key === value} onClick={() => onChange(key)}>
          {icon && <Icon name={icon} size={18} />}{label}
        </button>
      ))}
    </div>
  );
}
