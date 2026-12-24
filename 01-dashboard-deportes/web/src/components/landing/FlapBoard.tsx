"use client";
import { useEffect, useState } from "react";
import { useMotionOn } from "../immersive/kit";

const DRUM = "ABCDEFGHIJKLMNOPRSTUVZ0123456789";
const TICK = 75, TURNS = 5;

/** Station board: every letter spins a little longer than the one before it. */
export function FlapBoard({ text }: { text: string }) {
  const motion = useMotionOn();
  const [spin, setSpin] = useState({ text, tick: Infinity });
  const letters = [...text];
  const last = TURNS + letters.length;
  useEffect(() => {
    if (!motion) return;
    let tick = 0;
    const timer = setInterval(() => {
      tick++;
      setSpin({ text, tick });
      if (tick > last) clearInterval(timer);
    }, TICK);
    return () => clearInterval(timer);
  }, [text, motion, last]);
  const tick = spin.text === text ? spin.tick : 0;
  return (
    <div className="mk-flaps" role="img" aria-label={text}>
      {letters.map((letter, i) => {
        if (letter === " ") return <b key={i} className="mk-gap"> </b>;
        const turning = motion && tick <= TURNS + i;
        return (
          <b key={turning ? `${i}-${tick}` : i} className={`${/\d/.test(letter) ? "mk-digit" : ""} ${turning ? "mk-flipping" : ""}`}>
            {turning ? DRUM[(i * 7 + tick * 11) % DRUM.length] : letter}
          </b>
        );
      })}
    </div>
  );
}
