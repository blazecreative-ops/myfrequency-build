"use client";

import { useEffect, useState, useCallback } from "react";

// Minimal fetch+state hook. Dedupes the load-on-mount pattern across
// storefront / dashboard / library / app-shell components.
//
// Returns [data, { loading, error, refresh }]. Throw-free; callers decide
// how to render error/loading states.

export function useFetch<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(url !== null);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async () => {
    if (url === null) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? `HTTP ${res.status}`);
      setData(json);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "unknown error");
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    run();
  }, [run]);

  return [data, { loading, error, refresh: run }] as const;
}
