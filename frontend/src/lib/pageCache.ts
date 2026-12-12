import { useCallback, useEffect, useState } from "react";
import { ApiError } from "./api";
import type { AsyncState } from "./useAsync";

/**
 * Short-lived, in-memory copy of page data (stale-while-revalidate): a page shows its saved copy
 * immediately, then quietly refetches and swaps in fresh data. Nothing is written to disk.
 * Cleared on logout/expiry and by clearShellInfo()/refreshShellInfo(), which every data-changing action already calls.
 */
const TTL_MS = 10 * 60_000;
const store = new Map<string, { at: number; value: unknown }>();
let epoch = 0;

export function peekCache<T>(key: string): T | null {
  const hit = store.get(key);
  return hit && Date.now() - hit.at < TTL_MS ? (hit.value as T) : null;
}

export function clearPageCache(): void {
  epoch += 1;
  store.clear();
}

/** Runs the request and saves the result (unless the cache was cleared meanwhile, e.g. by a logout). */
export async function cachedFetch<T>(key: string, load: () => Promise<T>): Promise<T> {
  const mine = epoch;
  const value = await load();
  if (mine === epoch) store.set(key, { at: Date.now(), value });
  return value;
}

/** Like useAsync, but starts from the saved copy: `loading` is only true when there is nothing to show yet. */
export function useCached<T>(key: string, load: () => Promise<T>): AsyncState<T> {
  const [data, setData] = useState<T | null>(() => peekCache<T>(key));
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setData(peekCache<T>(key)); // a new key (page, filter, business) starts from its own saved copy, or empty
    cachedFetch(key, load)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : "Something went wrong."));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading: data === null && error === null, reload };
}
