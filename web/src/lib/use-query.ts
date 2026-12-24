"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface Query<T> {
  /** The newest answer; kept on screen while a reload is running. */
  data: T | null;
  loading: boolean;
  failed: boolean;
  reload: () => void;
}

/**
 * Load `fetcher()` on mount and again whenever `key` changes.
 *
 * Only the newest call may write its result, so switching quickly between two
 * views cannot leave the older answer on screen.
 */
export function useQuery<T>(key: string, fetcher: () => Promise<T>): Query<T> {
  const [state, setState] = useState<{ data: T | null; loading: boolean; failed: boolean }>({
    data: null,
    loading: true,
    failed: false,
  });
  const latestCall = useRef(0);
  const latestFetcher = useRef(fetcher);
  useEffect(() => {
    latestFetcher.current = fetcher;
  });

  const reload = useCallback(() => {
    const call = ++latestCall.current;
    setState((previous) => ({ data: previous.data, loading: true, failed: false }));
    latestFetcher.current().then(
      (data) => {
        if (call === latestCall.current) setState({ data, loading: false, failed: false });
      },
      () => {
        if (call === latestCall.current) setState({ data: null, loading: false, failed: true });
      },
    );
  }, []);

  useEffect(() => {
    reload();
    return () => {
      latestCall.current += 1;
    };
  }, [key, reload]);

  return { ...state, reload };
}
