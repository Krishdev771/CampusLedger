import { useCallback, useEffect, useRef, useState } from 'react';

/** Loads data when `deps` change. Late answers to old requests are ignored.
 *  Pass null as the loader to wait until something has been selected. */
export function useApi(loader, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);

  // A quiet reload keeps the current data on screen, even if it fails.
  const load = useCallback(async (quiet) => {
    const request = ++latest.current;
    if (!loader) return setState({ data: null, error: null, loading: false });
    if (!quiet) setState((previous) => ({ ...previous, error: null, loading: true }));
    try {
      const data = await loader();
      if (request === latest.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (request === latest.current && !quiet) setState({ data: null, error, loading: false });
    }
    // The caller lists what the loader depends on.
  }, deps);
  const reload = useCallback(() => load(false), [load]);
  const refresh = useCallback(() => load(true), [load]);

  useEffect(() => {
    reload();
    return () => { latest.current += 1; };
  }, [reload]);

  const setData = useCallback((data) => {
    latest.current += 1; // an answer still on its way is older than this
    setState({ data, error: null, loading: false });
  }, []);
  return { ...state, reload, refresh, setData };
}
