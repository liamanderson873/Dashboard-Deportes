"use client";

import { animate, motion as m, useMotionValue, useTransform, type AnimationPlaybackControls } from "motion/react";
import { useEffect, useRef, useState, type KeyboardEvent, type SyntheticEvent } from "react";
import { useMotionOn } from "./kit";

/** A press that has to last. Letting go early undoes it. Works with Space and Enter too. */
export function useHold(onDone: () => void, seconds: number) {
  const [held, setHeld] = useState(false);
  const progress = useMotionValue(0);
  const running = useRef<AnimationPlaybackControls | null>(null);
  useEffect(() => () => running.current?.stop(), []);
  const start = () => {
    setHeld(true);
    running.current?.stop();
    running.current = animate(progress, 1, {
      duration: seconds * (1 - progress.get()), ease: "linear",
      onComplete: () => { setHeld(false); progress.set(0); onDone(); },
    });
  };
  const release = () => {
    if (!held) return;
    setHeld(false);
    running.current?.stop();
    running.current = animate(progress, 0, { duration: 0.25 });
  };
  return {
    held,
    progress,
    handlers: {
      onPointerDown: start, onPointerUp: release, onPointerLeave: release, onPointerCancel: release, onBlur: release, onKeyUp: release,
      onContextMenu: (e: SyntheticEvent) => e.preventDefault(),
      onKeyDown: (e: KeyboardEvent) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); } },
    },
  };
}

/** Deletes only after a full press. */
export function HoldButton({ children, onDone, disabled }: { children: string; onDone: () => void; disabled?: boolean }) {
  const motion = useMotionOn();
  const { held, progress, handlers } = useHold(onDone, 1.2);
  const clip = useTransform(progress, (v) => `inset(0 ${100 - v * 100}% 0 0)`);
  return (
    <m.button type="button" className="mk-btn mk-hold" disabled={disabled} {...handlers} animate={{ scale: held && motion ? 0.97 : 1 }}>
      {children}
      <m.span aria-hidden="true" style={{ clipPath: clip }}>{children}</m.span>
    </m.button>
  );
}
