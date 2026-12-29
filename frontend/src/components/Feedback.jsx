export const Loading = () => <p className="feedback" role="status">Loading…</p>;
export const Empty = ({ children }) => <p className="feedback">{children}</p>;

export function Notice({ tone = 'info', children }) {
  return <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>;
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
