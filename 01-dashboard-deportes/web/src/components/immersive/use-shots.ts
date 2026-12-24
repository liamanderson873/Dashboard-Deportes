"use client";
import { useEffect, useState } from "react";
import { decodeCloud, type ShotCloud } from "@/lib/shot-cloud";

export type Loaded<T> = { state: "loading" } | { state: "failed" } | { state: "ready"; data: T };
type Entry = { key: string; value: Loaded<never> | { state: "ready"; data: unknown } };

/** Fetches once per address; an answer for an older address is dropped. */
export function useLoaded<T>(url: string | null, read: (response: Response) => Promise<T>): Loaded<T> {
  const [entry, setEntry] = useState<Entry | null>(null);
  useEffect(() => {
    if (!url) return;
    const abort = new AbortController();
    fetch(url, { signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const data = await read(response);
        if (!abort.signal.aborted) setEntry({ key: url, value: { state: "ready", data } });
      })
      .catch(() => { if (!abort.signal.aborted) setEntry({ key: url, value: { state: "failed" } }); });
    return () => abort.abort();
    // `read` is a module-level function at every call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  return entry && entry.key === url ? (entry.value as Loaded<T>) : { state: "loading" };
}

const readCloud = async (response: Response): Promise<ShotCloud> => decodeCloud(await response.arrayBuffer());
export const useShotCloud = (url: string | null) => useLoaded(url, readCloud);
