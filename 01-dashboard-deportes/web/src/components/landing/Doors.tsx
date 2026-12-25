"use client";

import Link from "@/components/Link";
import { AnimatePresence, motion as m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useMotionOn } from "../immersive/kit";
import { DoorScene, type SceneData, type SceneName } from "./DoorScenes";

export type Door = { href: string; title: string; text: string; scene: SceneName };

/** Ways into the site. Behind them, a scene of the section under the pointer. */
export function Doors({ id, doors, data }: { id: string; doors: Door[]; data: SceneData }) {
  const motion = useMotionOn();
  const [scene, setScene] = useState(doors[0].scene);
  return (
    <div className="mk-finale">
      <section id={id} className="mk-doors">
        <div className="mk-door-scenes" aria-hidden="true">
          <AnimatePresence initial={false}>
            <m.div
              key={scene}
              initial={motion ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: motion ? 0.35 : 0, delay: motion ? 0.1 : 0 } }}
              transition={{ duration: motion ? 0.4 : 0 }}
            >
              <DoorScene name={scene} data={data} />
            </m.div>
          </AnimatePresence>
        </div>
        <h2>Por dónde quieres empezar</h2>
        {doors.map((door) => (
          <Link
            key={door.href} href={door.href} data-on={door.scene === scene}
            onPointerEnter={() => setScene(door.scene)} onFocus={() => setScene(door.scene)}
          >
            <b>{door.title}</b><span>{door.text}</span>
          </Link>
        ))}
      </section>
      <div className="mk-signature-box"><Signature motion={motion} /></div>
    </div>
  );
}

const WORD = "Marcador", REACH = 90;
type Dot = { x: number; y: number; homeX: number; homeY: number; vx: number; vy: number; gold: boolean };

/** The name in dots that step aside when the pointer comes close. */
function Signature({ motion }: { motion: boolean }) {
  const element = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = element.current!, g = canvas.getContext("2d")!;
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-saira") || "sans-serif";
    const ratio = Math.min(window.devicePixelRatio, 2);
    let dots: Dot[] = [], width = 0, height = 0, frame = 0, visible = false, alive = true;
    const pointer = { x: -999, y: -999 };
    const paint = () => {
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, width, height);
      const r = width < 760 ? 1.5 : 2.6;
      for (const gold of [false, true]) {
        g.fillStyle = gold ? "#ffd35a" : "#dfe9e2";
        g.beginPath();
        for (const d of dots) if (d.gold === gold) { g.moveTo(d.x + r, d.y); g.arc(d.x, d.y, r, 0, 2 * Math.PI); }
        g.fill();
      }
    };
    const arrange = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      const mould = Object.assign(document.createElement("canvas"), { width, height });
      const ink = mould.getContext("2d", { willReadFrequently: true })!;
      const write = (size: number) => { ink.font = `italic 800 ${size}px ${font}`; };
      let size = height * 0.98;
      write(size);
      size *= Math.min(1, (width - 12) / ink.measureText(WORD).width);
      write(size);
      ink.textAlign = "center";
      ink.fillText(WORD, width / 2, height / 2 + size * 0.35);
      const { data } = ink.getImageData(0, 0, width, height);
      const step = width < 760 ? 4 : 7;
      dots = [];
      for (let y = 0; y < height; y += step) {
        for (let x = ((y / step) % 2) * (step / 2); x < width; x += step) {
          if (data[(y * width + Math.floor(x)) * 4 + 3] > 130) dots.push({ x, y, homeX: x, homeY: y, vx: 0, vy: 0, gold: (x * 7.3 + y * 3.1) % 10 < 1 });
        }
      }
      paint();
    };
    const move = () => {
      frame = 0;
      let speed = 0;
      for (const d of dots) {
        const dx = d.x - pointer.x, dy = d.y - pointer.y, distance = Math.hypot(dx, dy);
        const push = distance < REACH && distance > 0.1 ? ((1 - distance / REACH) * 5) / distance : 0;
        d.vx = (d.vx + dx * push + (d.homeX - d.x) * 0.045) * 0.84;
        d.vy = (d.vy + dy * push + (d.homeY - d.y) * 0.045) * 0.84;
        d.x += d.vx;
        d.y += d.vy;
        speed += Math.abs(d.vx) + Math.abs(d.vy);
      }
      paint();
      if (visible && speed > 0.5) frame = requestAnimationFrame(move);
    };
    const near = (e: globalThis.PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = e.clientX - box.left;
      pointer.y = e.clientY - box.top;
      if (motion) frame ||= requestAnimationFrame(move);
    };
    const leave = () => { pointer.x = pointer.y = -999; };
    const seen = new IntersectionObserver((entries) => { visible = entries.at(-1)!.isIntersecting; });
    const sized = new ResizeObserver(arrange);
    seen.observe(canvas);
    document.fonts.load(`italic 800 40px ${font}`).then(() => { if (alive) sized.observe(canvas); });
    canvas.addEventListener("pointermove", near);
    canvas.addEventListener("pointerleave", leave);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      seen.disconnect();
      sized.disconnect();
      canvas.removeEventListener("pointermove", near);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, [motion]);
  return <canvas ref={element} className="mk-signature" role="img" aria-label={WORD} />;
}
