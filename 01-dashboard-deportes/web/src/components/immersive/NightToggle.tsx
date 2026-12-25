"use client";

import { useSyncExternalStore, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { NIGHT_KEY } from "@/lib/night";

const CHANGE = "marcador-night-change";
const watch = (done: () => void) => {
  window.addEventListener(CHANGE, done);
  return () => window.removeEventListener(CHANGE, done);
};

/** Night ground, as the page opens, or day. The new light opens as a circle from the button. */
export function NightToggle() {
  const night = useSyncExternalStore(watch, () => "night" in document.documentElement.dataset, () => true);
  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement;
    const box = event.currentTarget.getBoundingClientRect();
    const change = () => {
      if (night) delete root.dataset.night;
      else root.dataset.night = "";
      try { localStorage.setItem(NIGHT_KEY, night ? "0" : "1"); } catch { /* Private mode: it lasts this visit. */ }
      flushSync(() => window.dispatchEvent(new Event(CHANGE)));
    };
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
    root.style.setProperty("--tx", `${box.x + box.width / 2}px`);
    root.style.setProperty("--ty", `${box.y + box.height / 2}px`);
    document.startViewTransition(change);
  };
  return (
    <button type="button" className="mk-night" aria-pressed={night} aria-label="Partido de noche" title="Partido de noche" onClick={toggle}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        {night
          ? <path d="M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.400M6.4 17.6 5 19" />
          : <path d="M20 14.500A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500Z" strokeLinejoin="round" />}
      </svg>
    </button>
  );
}
