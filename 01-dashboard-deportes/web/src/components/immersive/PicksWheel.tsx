"use client";

import { useCallback, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { clubColor } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { matchDay } from "@/lib/es-format";
import type { Outcome } from "@/lib/season-simulator";
import type { UpcomingForecast } from "@/lib/upcoming";
import { FAR, inFront, nextOpen, onWall, shortWay } from "@/lib/wheel";
import { FootballTeamLogo } from "../TeamCrest";
import { ModelBar, outcomeNames, PickButtons, PickTally, SIGNS, Verdict } from "./Forecasts";
import { useMotionOn } from "./kit";
import { usePicks } from "./picks-store";

/** Turn between two cards, and how long the verdict stays before the wheel goes on. */
const STEP = (13 * Math.PI) / 180, GAP = 22, READ = 2600;
const colorOf = (team: UpcomingForecast["home"]) => clubColor("football", { id: team.localId, name: team.name }) ?? "#145c39";
const slow = (t: number) => 1 - (1 - t) ** 3, slower = (t: number) => 1 - (1 - t) ** 5;

/** The next matches on a wheel that never ends. The one in front is the one you fill in. */
export function PicksWheel({ forecasts }: { forecasts: UpcomingForecast[] }) {
  const n = forecasts.length, motion = useMotionOn();
  const [picks, pick] = usePicks(), [front, setFront] = useState(0);
  const ring = useRef<HTMLOListElement>(null), at = useRef(0), frame = useRef(0), timer = useRef(0);
  const held = useRef<{ x: number; from: number; last: number; speed: number; moved: boolean } | null>(null), dragged = useRef(false);

  const step = () => (ring.current!.firstElementChild as HTMLElement).offsetWidth + GAP;
  const place = useCallback(() => {
    const cards = [...ring.current!.children] as HTMLElement[], radius = step() / STEP;
    cards.forEach((card, i) => {
      const away = shortWay(at.current, i, n), turn = away * STEP, { x, near } = onWall(turn, radius), shade = Math.min(1, Math.abs(away));
      card.style.transform = `translateX(${x.toFixed(1)}px) perspective(${FAR}px) translateZ(${near.toFixed(1)}px) rotateY(${(-turn).toFixed(4)}rad) scale(${(1.04 - shade * 0.12).toFixed(3)})`;
      card.style.setProperty("--shade", shade.toFixed(2));
      card.style.visibility = Math.abs(away) > 4 ? "hidden" : "";
    });
    setFront(inFront(at.current, n));
  }, [n]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(place);
    observer.observe(ring.current!);
    return () => { observer.disconnect(); cancelAnimationFrame(frame.current); clearTimeout(timer.current); };
  }, [place]);

  const turnTo = useCallback((target: number, time = 480, ease = slow) => {
    cancelAnimationFrame(frame.current);
    clearTimeout(timer.current);
    const from = at.current, began = performance.now();
    const tick = (now: number) => {
      const t = motion ? Math.min(1, Math.max(0, (now - began) / time)) : 1;
      at.current = from + (target - from) * ease(t);
      place();
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    tick(began);
    if (motion) return;
    at.current = target;
    place();
  }, [motion, place]);
  const goTo = (i: number) => turnTo(Math.round(at.current) + shortWay(Math.round(at.current), i, n));
  const done = forecasts.map((f) => picks[f.id] !== undefined), left = done.filter((d) => !d).length;
  /** At least one whole turn, and it stops on a match still to be chosen. */
  const spin = () => {
    const open = forecasts.flatMap((_, i) => (!done[i] && i !== front ? [i] : []));
    const to = open.length ? open[Math.floor(Math.random() * open.length)] : Math.floor(Math.random() * n);
    const now = Math.round(at.current);
    turnTo(now + n + ((to - now) % n + n) % n, 2600, slower);
  };
  const choose = (i: number, value: Outcome | null) => {
    if (dragged.current) return;
    pick(forecasts[i].id, value);
    clearTimeout(timer.current);
    if (value === null) return;
    const next = nextOpen(i, done.map((d, k) => d || k === i));
    if (next !== null) timer.current = window.setTimeout(() => goTo(next), READ);
  };

  const down = (e: PointerEvent) => {
    dragged.current = false;
    if (e.button) return;
    clearTimeout(timer.current);
    held.current = { x: e.clientX, from: at.current, last: e.clientX, speed: 0, moved: false };
  };
  const move = (e: PointerEvent) => {
    const h = held.current;
    if (!h) return;
    if (!h.moved && Math.abs(e.clientX - h.x) > 6) { h.moved = dragged.current = true; cancelAnimationFrame(frame.current); h.from = at.current; h.x = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }
    if (!h.moved) return;
    h.speed = h.speed * 0.6 + (h.last - e.clientX) * 0.4;
    h.last = e.clientX;
    at.current = h.from + (h.x - e.clientX) / step();
    place();
  };
  const up = () => {
    const h = held.current;
    held.current = null;
    // Thrown hard, it runs past several matches before it stops.
    if (h?.moved) turnTo(Math.round(at.current + (h.speed * 16) / step()), 500 + Math.min(1400, Math.abs(h.speed) * 26));
  };
  const arrow = (side: -1 | 1, label: string, d: string) => (
    <button type="button" className="wheel-arrow" data-side={side} aria-label={label} onClick={() => turnTo(Math.round(at.current) + side)}><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d={d} /></svg></button>
  );
  return (
    <div className="wheel">
      <div className="wheel-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDragStart={(e) => e.preventDefault()}>
        <ol ref={ring}>
          {forecasts.map((f, i) => {
            const mine = picks[f.id];
            return (
              <li key={f.id} style={vars({ "--a": colorOf(f.home), "--b": colorOf(f.away) })} onClick={() => { if (!dragged.current && i !== front) goTo(i); }}>
                <article className="wheel-card" inert={i !== front} aria-label={`${f.home.short} – ${f.away.short}`}>
                  <div className="wheel-clash">
                    {[f.home, f.away].map((team, k) => <i key={k}><FootballTeamLogo id={team.localId} name={team.name} size={64} /></i>)}
                    {mine !== undefined && <b aria-hidden="true">{SIGNS[mine]}</b>}
                  </div>
                  <small>{matchDay(f.date)}</small>
                  <h3><span>{f.home.short}</span><span>{f.away.short}</span></h3>
                  <ModelBar forecast={f} pick={mine} motion={motion && i === front} />
                  <PickButtons forecast={f} pick={mine} onPick={(value) => choose(i, value)} />
                  <p role="status">{mine === undefined ? "¿Quién gana? Elige y verás lo que dice el modelo." : <Verdict forecast={f} pick={mine} motion={motion && i === front} />}</p>
                </article>
              </li>
            );
          })}
        </ol>
        {n > 1 && <>{arrow(-1, "Partido anterior", "M15 5 8 12l7 7")}{arrow(1, "Partido siguiente", "m9 5 7 7-7 7")}</>}
      </div>
      <div className="wheel-slip">
        <ol aria-label="Tu boleto">
          {forecasts.map((f, i) => {
            const mine = picks[f.id];
            return (
              <li key={f.id}>
                <button type="button" aria-current={i === front || undefined} aria-label={`${f.home.short} – ${f.away.short}: ${mine === undefined ? "sin elegir" : outcomeNames(f)[mine]}`} onClick={() => goTo(i)}>
                  <FootballTeamLogo id={f.home.localId} name={f.home.name} size={26} /><FootballTeamLogo id={f.away.localId} name={f.away.name} size={26} />
                  <b data-empty={mine === undefined || undefined}>{mine === undefined ? "·" : SIGNS[mine]}</b>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="mk-btn-row">
          {n > 2 && motion && <button type="button" className="mk-btn mk-btn-solid" onClick={spin}>Girar la ruleta</button>}
          <PickTally forecasts={forecasts} picks={picks} />
          {left > 0 && left < n && <p className="wheel-left">{left === 1 ? "Te queda uno." : `Te quedan ${left}.`}</p>}
        </div>
      </div>
    </div>
  );
}
