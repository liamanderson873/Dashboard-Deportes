"use client";

import { useMemo, useSyncExternalStore } from "react";
import { parsePicks, PICKS_KEY, setPick, type Picks } from "@/lib/forecast-picks";
import type { Outcome } from "@/lib/season-simulator";

const CHANGE = "marcador-picks-change";
/** Used when the browser refuses to store: the picks last this visit. */
let memory: string | null = null;
let blocked = false;
function read() {
  if (blocked) return memory;
  try { return localStorage.getItem(PICKS_KEY); } catch { return memory; }
}
function watch(done: () => void) {
  window.addEventListener("storage", done);
  window.addEventListener(CHANGE, done);
  return () => {
    window.removeEventListener("storage", done);
    window.removeEventListener(CHANGE, done);
  };
}
export function usePicks(): [Picks, (id: number, pick: Outcome | null) => void] {
  const raw = useSyncExternalStore(watch, read, () => null);
  const picks = useMemo(() => parsePicks(raw), [raw]);
  const pick = (id: number, value: Outcome | null) => {
    memory = JSON.stringify(setPick(parsePicks(read()), id, value));
    try { localStorage.setItem(PICKS_KEY, memory); blocked = false; } catch { blocked = true; }
    window.dispatchEvent(new Event(CHANGE));
  };
  return [picks, pick];
}
