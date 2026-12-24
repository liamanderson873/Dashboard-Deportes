"use client";
import { useSyncExternalStore } from "react";
const watch = (done: () => void) => {
  window.addEventListener("resize", done);
  return () => window.removeEventListener("resize", done);
};
/** Viewport width; the server draws the desktop layout. */
export const useWidth = () => useSyncExternalStore(watch, () => document.documentElement.clientWidth, () => 1280);
