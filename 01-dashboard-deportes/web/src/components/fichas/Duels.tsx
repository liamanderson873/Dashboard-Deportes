"use client";

import { animate } from "motion/react";
import Link from "@/components/Link";
import { useEffect, useMemo, useRef, useState } from "react";
import { clubColor, onDark } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { duelWheel, type Duel } from "@/lib/duels";
import type { SeasonResult } from "@/lib/season-table";
import { useMotionOn } from "../immersive/kit";
import { useRoom } from "../immersive/use-width";
import { FootballTeamLogo } from "../TeamCrest";

type Team = { id: number; name: string; short: string };
export type DuelResult = SeasonResult & { href?: string };
const dot = (turn: number, r: number) => [Math.sin(turn * 2 * Math.PI) * r, -Math.cos(turn * 2 * Math.PI) * r] as const;
const at = (turn: number, r: number) => dot(turn, r).map((v) => v.toFixed(1)).join(" ");
const arc = (from: number, to: number, r: number, back = false) => `A${r} ${r} 0 ${Math.abs(to - from) > 0.5 ? 1 : 0} ${back ? 0 : 1} ${at(to, r)}`;
/** Stretch of ring between two radii. */
const band = (from: number, to: number, inner: number, outer: number) => `M${at(from, outer)}${arc(from, to, outer)}L${at(to, inner)}${arc(to, from, inner, true)}Z`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The followed team opens up to this share of the ring, so its ribbons can be told apart. */
const OPEN = 0.3;

/** Who has beaten whom: a ribbon per match, in the winner's colour. */
export function Duels({ teams, results, league }: { teams: Team[]; results: DuelResult[]; league: string }) {
  const motion = useMotionOn();
  /** `turn` goes from 0 to 1 while the ring closes over `before` and opens for `me`. */
  const [{ me, before, turn }, setFocus] = useState({ me: teams[0].id, before: teams[0].id, turn: 1 });
  const run = useRef<ReturnType<typeof animate> | null>(null);
  useEffect(() => () => run.current?.stop(), []);
  const follow = (id: number) => {
    if (id === me) return;
    run.current?.stop();
    run.current = animate(0, 1, { duration: motion ? 0.7 : 0, ease: [0.3, 0.7, 0.2, 1], onUpdate: (t) => setFocus({ me: id, before: me, turn: t }) });
  };
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(host.current!);
    return () => observer.disconnect();
  }, []);
  const size = Math.min(width, useRoom(190, 340, 720)), crest = size < 480 ? 26 : 38;
  const outer = size / 2 - crest - 8, inner = outer - (size < 480 ? 9 : 13), ring = inner - 4;
  const wheel = useMemo(() => {
    const extra = (OPEN / (1 - OPEN)) * (teams.length - 1) - 1;
    return duelWheel(teams.map((t) => t.id), results, (id) => 1 + Math.max(0, extra) * ((id === me ? turn : 0) + (id === before && id !== me ? 1 - turn : 0)));
  }, [teams, results, me, before, turn]);
  const info = new Map(teams.map((t) => [t.id, t]));
  const colour = (id: number) => onDark(clubColor("football", { id, name: info.get(id)!.name }) ?? "#8b929a");
  const mine = wheel.teams.find((t) => t.id === me)!, team = info.get(me)!;
  const plays = (d: Duel) => d.home === me || d.away === me;
  const ribbon = (d: Duel) => {
    const [a, b] = [d.at[d.home], d.at[d.away]];
    return `M${at(a[0], ring)}${arc(a[0], a[1], ring)}Q0 0 ${at(b[0], ring)}${arc(b[0], b[1], ring)}Q0 0 ${at(a[0], ring)}Z`;
  };
  const own = (wheel.duels as (Duel & { href?: string })[]).filter(plays).sort((a, b) => b.date.localeCompare(a.date));
  const lists = ([["Ha ganado a", own.filter((d) => d.winner === me)], ["Ha empatado con", own.filter((d) => d.winner === null)], ["Ha perdido con", own.filter((d) => d.winner !== null && d.winner !== me)]] as const);
  return (
    <div className="ficha-compare duels" style={vars({ "--me": colour(me) })}>
      <div className="duels-wheel" ref={host}>
        <div style={{ width: size, height: size }}>
          <svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} role="img" aria-label={`Rueda con los ${plural(results.length, "partido", "partidos")} jugados en ${league}. ${team.name}: ${mine.won} ganados, ${mine.drawn} empatados y ${mine.lost} perdidos.`}>
            {wheel.duels.map((d, i) => !plays(d) && <path key={i} className="duels-rest" d={ribbon(d)} />)}
            {own.map((d) => <path key={`${d.home}-${d.away}`} className="duels-own" data-draw={d.winner === null || undefined} d={ribbon(d)} fill={d.winner === null ? "#aeb9b2" : colour(d.winner)} />)}
            {wheel.teams.map(({ id, slice: [from, to], won, drawn, lost }) => {
              const played = won + drawn + lost || 1, w = from + ((to - from) * won) / played, e = w + ((to - from) * drawn) / played;
              return (
                <g key={id} opacity={id === me || own.some((d) => d.home === id || d.away === id) ? 1 : 0.45}>
                  {won > 0 && <path d={band(from, w, inner, outer)} fill={colour(id)} />}
                  {drawn > 0 && <path d={band(w, e, inner, outer)} fill="#aeb9b2" />}
                  {lost > 0 && <path d={band(e, to, inner, outer)} fill="#39443e" />}
                </g>
              );
            })}
          </svg>
          {wheel.teams.map(({ id, slice }) => {
            const [x, y] = dot((slice[0] + slice[1]) / 2, outer + crest / 2 + 5);
            return (
              <button key={id} type="button" aria-pressed={id === me} aria-label={info.get(id)!.name} title={info.get(id)!.name}
                style={{ width: crest + 6, height: crest + 6, transform: `translate(${(size / 2 + x - crest / 2 - 3).toFixed(1)}px, ${(size / 2 + y - crest / 2 - 3).toFixed(1)}px)` }}
                onClick={() => follow(id)}
              ><FootballTeamLogo id={id} name={info.get(id)!.name} size={crest - 4} /></button>
            );
          })}
        </div>
      </div>
      <div className="duels-side">
        <div className="duels-head">
          <FootballTeamLogo id={me} name={team.name} size={58} />
          <h3>{team.short}</h3>
          <p aria-live="polite"><span><b>{mine.won}</b> ganados</span> <span><b>{mine.drawn}</b> empatados</span> <span><b>{mine.lost}</b> perdidos</span></p>
        </div>
        {lists.map(([label, list]) => list.length > 0 && (
          <section key={label}>
            <h4>{label}</h4>
            <ul>
              {list.map((d) => {
                const home = d.home === me, rival = info.get(home ? d.away : d.home)!, score = home ? `${d.hg}-${d.ag}` : `${d.ag}-${d.hg}`;
                const body = <><FootballTeamLogo id={rival.id} name={rival.name} size={26} /><span>{rival.short}</span><b>{score}</b></>;
                return <li key={`${d.home}-${d.away}`} title={home ? "En casa" : "Fuera"}>{d.href ? <Link href={d.href} aria-label={`${rival.name}, ${score}, ${home ? "en casa" : "fuera"}. Ver el partido`}>{body}</Link> : <span>{body}</span>}</li>;
              })}
            </ul>
          </section>
        ))}
      </div>
      <p className="ficha-chase-note">Cada cinta es un partido y lleva el color de quien lo ganó; en gris, los empates. En el borde, el reparto de cada equipo: victorias en su color, empates en gris claro y derrotas en gris oscuro. Pulsa un escudo para seguir a ese equipo.</p>
    </div>
  );
}
