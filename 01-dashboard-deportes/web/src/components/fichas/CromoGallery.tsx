"use client";

import Link from "@/components/Link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { contrastRatio, shirtColors } from "@/lib/club-colors";
import { CROMO_LISTS, type Cromo, type CromoMetric } from "@/lib/cromos";
import { vars } from "@/lib/css-vars";
import { shirtName, thousands } from "@/lib/es-format";
import { FAR, onWall } from "@/lib/wheel";
import { Segmented } from "../immersive/kit";
import { FootballTeamLogo } from "../TeamCrest";
import { Shirt } from "./Shirt";

/** Turn between one sticker and the next, as if they stood around the viewer. */
const STEP = (8 * Math.PI) / 180;

/** The best of the season as stickers on a curved wall. It is a normal scrolling row, bent while it moves. */
export function CromoGallery({ lists, base }: { lists: Record<CromoMetric, Cromo[]>; base: string }) {
  const options = CROMO_LISTS.filter(([key]) => lists[key].length > 0);
  const [metric, setMetric] = useState<CromoMetric>(options[0]?.[0] ?? "goals");
  const row = useRef<HTMLOListElement>(null);
  const drag = useRef<{ x: number; from: number; moved: boolean; speed: number; at: number } | null>(null), dragged = useRef(false), glide = useRef(0);
  const [, , one, many] = CROMO_LISTS.find(([key]) => key === metric)!;

  useEffect(() => {
    const list = row.current!;
    let frame = 0;
    const bend = () => {
      frame = 0;
      const middle = list.scrollLeft + list.clientWidth / 2, cards = [...list.children] as HTMLElement[];
      const wide = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : 1, radius = wide / STEP;
      for (const card of cards) {
        const away = card.offsetLeft + card.offsetWidth / 2 - middle, turn = Math.max(-0.7, Math.min(0.7, away / radius));
        const wall = onWall(turn, radius), near = wall.near, x = Math.abs(turn) < 0.7 ? wall.x - away : 0;
        card.style.transform = `translateX(${x.toFixed(1)}px) perspective(${FAR}px) translateZ(${near.toFixed(1)}px) rotateY(${(-turn).toFixed(4)}rad)`;
      }
    };
    const soon = () => { frame ||= requestAnimationFrame(bend); };
    bend();
    list.addEventListener("scroll", soon, { passive: true });
    const observer = new ResizeObserver(soon);
    observer.observe(list);
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(glide.current); observer.disconnect(); list.removeEventListener("scroll", soon); };
  }, [metric]);

  const down = (e: PointerEvent<HTMLOListElement>) => {
    dragged.current = false;
    if (e.pointerType !== "mouse" || e.button) return;
    cancelAnimationFrame(glide.current);
    drag.current = { x: e.clientX, from: e.currentTarget.scrollLeft, moved: false, speed: 0, at: e.clientX };
  };
  const move = (e: PointerEvent<HTMLOListElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!e.buttons) { drag.current = null; return; }
    if (!d.moved && Math.abs(e.clientX - d.x) > 5) { d.moved = dragged.current = true; e.currentTarget.dataset.drag = ""; e.currentTarget.setPointerCapture(e.pointerId); }
    if (!d.moved) return;
    d.speed = d.speed * 0.6 + (d.at - e.clientX) * 0.4;
    d.at = e.clientX;
    e.currentTarget.scrollLeft = d.from + d.x - e.clientX;
  };
  const up = (e: PointerEvent<HTMLOListElement>) => {
    const list = e.currentTarget;
    let speed = drag.current?.moved ? drag.current.speed : 0;
    drag.current = null;
    const slide = () => {
      if (Math.abs(speed) < 0.6) { delete list.dataset.drag; return; }
      list.scrollLeft += speed;
      speed *= 0.94;
      glide.current = requestAnimationFrame(slide);
    };
    slide();
  };
  const jump = (side: 1 | -1) => row.current!.scrollBy({ left: side * row.current!.clientWidth * 0.6, behavior: "smooth" });
  if (!options.length) return null;
  return (
    <div id="cromos" className="cromos mk">
      <h2>Cromos de la temporada</h2>
      <div className="cromos-bar">
        <Segmented label="En qué destacan" value={metric} onChange={(next) => { setMetric(next); row.current!.scrollLeft = 0; }} options={options.map(([key, label]) => [key, label] as const)} />
        <div>
          {([[-1, "Cromos anteriores", "M15 5 8 12l7 7"], [1, "Cromos siguientes", "m9 5 7 7-7 7"]] as const).map(([side, label, d]) => (
            <button key={side} type="button" aria-label={label} onClick={() => jump(side)}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d={d} /></svg></button>
          ))}
        </div>
      </div>
      <ol
        ref={row} key={metric} className="cromos-row" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } }} onDragStart={(e) => e.preventDefault()}
      >
        {lists[metric].map((c, i) => {
          const { color, trim } = shirtColors({ id: c.clubId, name: c.club }), brand = (color === "#ffffff" ? trim : color) ?? "#145c39", ink = contrastRatio("#ffffff", brand) >= 3 ? "#ffffff" : "#121418";
          return (
            <li key={c.id}>
              <Link href={`${base}/jugador/${c.id}`} className="cromo" style={vars({ "--c": brand, "--trim": trim && trim !== brand ? trim : "#ffffff", "--ink": ink })} aria-label={`${i + 1}. ${c.name}, ${c.club}: ${thousands(c.value)} ${c.value === 1 ? one : many}`}>
                <span className="cromo-top"><b>{i + 1}</b><FootballTeamLogo id={c.clubId} name={c.club} size={46} /></span>
                <Shirt color={color} trim={trim} number={c.number} />
                <span className="cromo-name"><small>{c.name.replace(shirtName(c.name), "").trim() || c.club}</small><strong>{shirtName(c.name)}</strong></span>
                <span className="cromo-figure"><em>{thousands(c.value)}</em><span>{c.value === 1 ? one : many}<br />{thousands(c.minutes)} min</span></span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
