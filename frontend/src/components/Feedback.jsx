import Icon from './Icon.jsx';

export const Loading = () => (
  <div className="skeleton" role="status">
    <span className="visually-hidden">Loading…</span>
    <i /><i /><i />
  </div>
);
export const Empty = ({ children, icon = 'inbox' }) => <div className="empty"><span><Icon name={icon} size={24} /></span><p>{children}</p></div>;

const NOTICE_ICONS = { info: 'info', success: 'check', error: 'alert' };
export function Notice({ tone = 'info', children }) {
  return (
    <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon name={NOTICE_ICONS[tone]} size={18} /><div>{children}</div>
    </div>
  );
}

export const ErrorNotice = ({ error }) => (error ? <Notice tone="error">{error.message}</Notice> : null);

/** Shows the loading or error state of a useApi result, or its content. */
export function Loaded({ state, children }) {
  if (state.error) {
    return (
      <Notice tone="error">
        {state.error.message} <button type="button" className="link" onClick={state.reload}>Try again</button>
      </Notice>
    );
  }
  if (state.data == null) return state.loading ? <Loading /> : null;
  return <div className={state.loading ? 'is-refreshing' : undefined}>{children(state.data)}</div>;
}
