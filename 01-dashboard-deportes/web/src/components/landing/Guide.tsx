"use client";

import { useEffect, useRef, useState } from "react";
import { chapterAt, goToChapter, scrollBehavior, STORY, storyPosition } from "./steps";

export type Stop = { label: string; id: string };

/** Thread along the top and marks at the side: where you are and a way to jump. */
export function Guide({ chapters, stops }: { chapters: string[]; stops: Stop[] }) {
  const thread = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const page = document.documentElement;
      thread.current!.style.transform = `scaleX(${window.scrollY / Math.max(1, page.scrollHeight - window.innerHeight)})`;
      const reached = stops.findLastIndex(({ id }) => document.getElementById(id)!.getBoundingClientRect().top < window.innerHeight / 2);
      setCurrent(reached < 0
        ? chapterAt(storyPosition(document.getElementById(STORY)!, chapters.length), chapters.length)
        : chapters.length + reached);
    };
    const later = () => { frame ||= requestAnimationFrame(read); };
    later();
    window.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", later);
    return () => {
      window.removeEventListener("scroll", later);
      window.removeEventListener("resize", later);
      cancelAnimationFrame(frame);
    };
  }, [chapters, stops]);
  // The story has its own index at the foot of the screen.
  const hidden = current < chapters.length;
  return (
    <>
      <div className="mk-progress" aria-hidden="true" data-away={hidden || undefined}><i ref={thread} style={{ transform: "scaleX(0)" }} /></div>
      <nav className="mk-chapters" aria-label="Partes de la página" data-away={hidden || undefined}>
        {[...chapters, ...stops.map((s) => s.label)].map((label, i) => (
          <button
            key={label} type="button" aria-current={current === i ? "step" : undefined}
            onClick={() => (i < chapters.length
              ? goToChapter(i)
              : document.getElementById(stops[i - chapters.length].id)!.scrollIntoView({ behavior: scrollBehavior() }))}
          >
            <i /><span>{label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
