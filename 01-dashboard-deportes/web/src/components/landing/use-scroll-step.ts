"use client";
import { useEffect, useEffectEvent, useState, type RefObject } from "react";

/**
 * Turns the scroll through a tall section into a whole number.
 * `toStep` receives 0 when the section reaches the top and 1 when it is about to leave.
 */
export function useScrollStep(section: RefObject<HTMLElement | null>, first: number, toStep: (progress: number) => number) {
  const [step, setStep] = useState(first);
  const read = useEffectEvent(() => {
    const box = section.current?.getBoundingClientRect();
    if (box?.height) setStep(toStep(Math.min(1, Math.max(0, -box.top / (box.height - window.innerHeight)))));
  });
  useEffect(() => {
    let frame = 0;
    const later = () => { frame ||= requestAnimationFrame(() => { frame = 0; read(); }); };
    later();
    window.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", later);
    return () => {
      window.removeEventListener("scroll", later);
      window.removeEventListener("resize", later);
      cancelAnimationFrame(frame);
    };
  }, []);
  const goTo = (progress: number) => {
    const element = section.current!;
    window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY + (element.offsetHeight - window.innerHeight) * progress });
  };
  return [step, goTo] as const;
}
