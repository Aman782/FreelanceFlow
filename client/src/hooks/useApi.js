import { useCallback, useEffect, useState } from 'react';

/**
 * Loads data for a component and tracks loading / error state.
 *
 *   const { data, meta, loading, error, reload } =
 *     useApi((signal) => clientsApi.list({ page }, signal), [page]);
 *
 * - Re-runs whenever a value in `deps` changes, or when reload() is called.
 * - Aborts the previous request when deps change or the component unmounts,
 *   so a slow old response can never overwrite a newer one.
 * - Keeps the previous data while reloading, so lists don't flash empty.
 *
 * Deliberately tiny: this app doesn't need a caching library.
 */
export function useApi(fetcher, deps) {
  const [state, setState] = useState({ data: undefined, meta: undefined, error: null, loading: true });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true, error: null }));

    fetcher(controller.signal)
      .then((response) => setState({ data: response?.data, meta: response?.meta, error: null, loading: false }))
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setState((previous) => ({ ...previous, error, loading: false }));
      });

    return () => controller.abort();
    // `fetcher` is a new function every render; `deps` says when to refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  return { ...state, reload };
}
