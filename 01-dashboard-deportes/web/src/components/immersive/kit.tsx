"use client";

import { motion as m } from "motion/react";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

export const spring = { type: "spring", stiffness: 420, damping: 30 } as const;
export const soft = { type: "spring", stiffness: 240, damping: 26 } as const;
export const instant = { duration: 0 } as const;

const REDUCED = "(prefers-reduced-motion: reduce)";
const watchMotion = (done: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", done);
  return () => query.removeEventListener("change", done);
};
/** False on the server and with reduced motion, so the page is complete before any animation. */
export const useMotionOn = () =>
  useSyncExternalStore(watchMotion, () => !window.matchMedia(REDUCED).matches, () => false);

const never = () => () => {};
/** False on the server and in the first render, for what can only be drawn in the browser. */
export const useMounted = () => useSyncExternalStore(never, () => true, () => false);

/** One leaf of a split-flap board. */
export function Flap({ value, motion }: { value: ReactNode; motion: boolean }) {
  return (
    <span className="mk-flap">
      <m.b
        key={String(value)}
        initial={motion ? { rotateX: -80 } : false}
        animate={{ rotateX: 0 }}
        transition={{ duration: 0.16 }}
      >
        {value}
      </m.b>
    </span>
  );
}
export function Flaps({ text, motion }: { text: string; motion: boolean }) {
  return <>{[...text].map((c, i) => <Flap key={i} value={c} motion={motion} />)}</>;
}

/** Digits that run up to the figure once, after the page has loaded. */
export function RollingFlaps({ text }: { text: string }) {
  const motion = useMotionOn();
  const [step, setStep] = useState<number | null>(null);
  const last = 5 + [...text].length * 2;
  useEffect(() => {
    if (!motion) return;
    let k = 0;
    const timer = setInterval(() => {
      k++;
      setStep(k < last ? k : null);
      if (k >= last) clearInterval(timer);
    }, 55);
    return () => clearInterval(timer);
  }, [motion, last]);
  return (
    <span>
      <span className="mk-hidden-text">{text}</span>
      {[...text].map((c, i) => {
        if (!/\d/.test(c)) return <i key={i} aria-hidden="true">{c}</i>;
        const turns = 5 + i * 2;
        const shown = step === null || step >= turns ? c : String((Number(c) + turns - step) % 10);
        return <span key={i} aria-hidden="true"><Flap value={shown} motion={motion} /></span>;
      })}
    </span>
  );
}

export function Segmented<T extends string | number>({ label, value, onChange, options }: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly (readonly [T, ReactNode])[];
}) {
  return (
    <div className="mk-segmented" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)}>{text}</button>
      ))}
    </div>
  );
}

/** Modal sheet over the page. The native dialog keeps focus and Escape; closing waits for the fade. */
export function Sheet({ label, onClose, children }: {
  label: string;
  onClose: () => void;
  children: (close: () => void) => ReactNode;
}) {
  const motion = useMotionOn();
  const dialog = useRef<HTMLDialogElement>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(onClose, motion ? 200 : 0);
    return () => clearTimeout(timer);
  }, [leaving, motion, onClose]);
  const close = () => setLeaving(true);
  return (
    <dialog
      ref={dialog}
      className="mk mk-sheet mk-sheet-card"
      data-leaving={leaving}
      aria-label={label}
      onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => { if (e.target === dialog.current) close(); }}
    >
      {children(close)}
    </dialog>
  );
}

/** Heading whose words rise from their own line when it comes into view. */
export function RisingTitle({ text, motion }: { text: string; motion: boolean }) {
  return (
    <m.h2
      className="mk-title"
      key={String(motion)}
      initial={motion ? "down" : false}
      whileInView="up"
      viewport={{ once: true, amount: 0.5 }}
      transition={{ staggerChildren: 0.07 }}
    >
      <span className="mk-hidden-text">{text}</span>
      {text.split(" ").map((word, i) => (
        <Fragment key={i}>
          <span aria-hidden="true">
            <m.span variants={{ down: { y: "112%" }, up: { y: 0, transition: { duration: 0.62, ease: [0.2, 0.85, 0.2, 1] } } }}>
              {word}
            </m.span>
          </span>{" "}
        </Fragment>
      ))}
    </m.h2>
  );
}
