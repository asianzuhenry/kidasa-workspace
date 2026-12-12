import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Helper for URL-driven filter state. Setting any key other than `page` resets page to 1. */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams();
  const get = (key: string) => params.get(key) ?? '';
  const update = useCallback(
    (changes: Record<string, string | undefined>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          let resetPage = false;
          Object.entries(changes).forEach(([k, v]) => {
            if (v === undefined || v === '') next.delete(k);
            else next.set(k, v);
            if (k !== 'page') resetPage = true;
          });
          if (resetPage && !('page' in changes)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );
  const clearAll = useCallback(() => setParams({}, { replace: true }), [setParams]);
  return { params, get, update, clearAll };
}
