"use client";
import { useSyncExternalStore } from "react";
const watch = (done: () => void) => {
  window.addEventListener("resize", done);
  return () => window.removeEventListener("resize", done);
};
/** Viewport width; the server draws the desktop layout. */
export const useWidth = () => useSyncExternalStore(watch, () => document.documentElement.clientWidth, () => 1280);
/** Height of a chart that must be seen whole under the sticky header: the window less what goes around the chart. */
export const useRoom = (around: number, least: number, most: number) => {
  const height = useSyncExternalStore(watch, () => window.innerHeight, () => 860);
  return Math.round(Math.max(least, Math.min(most, height - around)));
};
