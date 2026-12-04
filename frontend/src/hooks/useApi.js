import { useCallback, useEffect, useState } from 'react';

/**
 * Runs `fetcher` on mount and whenever it changes (wrap it in useCallback).
 * Returns { data, setData, loading, error, reload }.
 * Responses from stale calls are ignored so fast filter changes don't flicker.
 */
export function useApi(fetcher) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetcher()
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [fetcher, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  return { data, setData, loading, error, reload };
}
