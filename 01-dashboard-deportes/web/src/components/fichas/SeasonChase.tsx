"use client";

import { animate, type AnimationPlaybackControls } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { clubColor } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import type { ChaseTeam } from "@/lib/season-table";
import { Segmented, useMotionOn } from "../immersive/kit";
import { useRoom } from "../immersive/use-width";
import { FootballTeamLogo } from "../TeamCrest";

const SMOOTH = 8;
const ease = (f: number) => f * f * (3 - 2 * f);
/** Value between two matches; the last known one for a team with a match less. */
const between = (values: number[], t: number, soft: boolean) => {
  const i = Math.min(Math.floor(t), values.length - 1), next = values[Math.min(i + 1, values.length - 1)], f = t - Math.floor(t);
  return values[i] + (next - values[i]) * (soft ? ease(f) : f);
};
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The club's season against the whole league, drawn match by match. */
export function SeasonChase({ teams, me, league, start = "places", onMe }: {
  teams: ChaseTeam[];
  me: number;
  league: string;
  start?: "places" | "points";
  /** In the league page any team can be the main one: the last chosen takes the lead and the one before is its rival. */
  onMe?: (id: number) => void;
}) {
  const motion = useMotionOn();
  const last = teams[0].places.length - 1;
  const mine = teams.find((t) => t.id === me)!;
  const at = teams.indexOf(mine);
  const [rivalId, setRival] = useState(teams[at === 0 ? 1 : 0].id);
  const [mode, setMode] = useState<"places" | "points">(start);
  const [time, setTime] = useState(last);
  /** 0 draws places and 1 draws points; in between the lines are changing shape. */
  const [blend, setBlend] = useState(start === "points" ? 1 : 0);
  const [playing, setPlaying] = useState(false);
  const run = useRef<AnimationPlaybackControls | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(host.current!);
    return () => { observer.disconnect(); run.current?.stop(); };
  }, []);

  const small = width < 600, room = useRoom(350, 340, 620), height = small ? 470 : room;
  const box = { left: small ? 40 : 46, right: width - (small ? 34 : 46), top: 24, bottom: height - 40 };
  const most = Math.max(1, ...teams.map((t) => t.points.at(-1)!));
  const x = (t: number) => box.left + ((box.right - box.left) * t) / Math.max(1, last);
  const place = (v: number) => box.top + ((box.bottom - box.top) * (v - 1)) / (teams.length - 1);
  const point = (v: number) => box.bottom - ((box.bottom - box.top) * v) / most;
  const y = (team: ChaseTeam, t: number) => place(between(team.places, t, true)) * (1 - blend) + point(between(team.points, t, false)) * blend;
  const lines = useMemo(() => new Map(teams.map((team) => {
    let d = "";
    for (let i = 0; i <= last * SMOOTH; i++) d += `${i ? "L" : "M"}${x(i / SMOOTH).toFixed(1)} ${y(team, i / SMOOTH).toFixed(1)}`;
    return [team.id, d];
  // eslint-disable-next-line react-hooks/exhaustive-deps -- x and y follow from these
  })), [teams, width, blend]);

  const rival = teams.find((t) => t.id === rivalId && t !== mine) ?? teams[at === 0 ? 1 : 0];
  const round = Math.round(time);
  const gap = between(mine.points, round, false) - between(rival.points, round, false);
  const play = () => {
    run.current?.stop();
    if (playing) { setPlaying(false); return; }
    const from = time >= last ? 0 : time;
    setPlaying(true);
    run.current = animate(from, last, { duration: motion ? (last - from) * 0.42 : 0, ease: "linear", onUpdate: setTime, onComplete: () => setPlaying(false) });
  };
  const show = (next: "places" | "points") => {
    setMode(next);
    animate(blend, next === "points" ? 1 : 0, { duration: motion ? 0.7 : 0, ease: [0.3, 0.7, 0.2, 1], onUpdate: setBlend });
  };
  const go = (to: number) => { run.current?.stop(); setPlaying(false); setTime(to); };
  const shade = (team: ChaseTeam) => clubColor("football", team) ?? "#8b929a";
  const front = [rival, mine];
  /** Between the two lines, apart for the stretches where each one is ahead. */
  const gaps = { ahead: "", behind: "" };
  for (let i = 0; i < last; i++) {
    const [a, b, c, d] = [y(mine, i), y(mine, i + 1), y(rival, i + 1), y(rival, i)];
    gaps[a + b <= c + d ? "ahead" : "behind"] += `M${x(i)} ${a}L${x(i + 1)} ${b}V${c}L${x(i)} ${d}Z`;
  }
  const ticks = mode === "places" ? [1, Math.round(teams.length / 4), Math.round(teams.length / 2), Math.round((teams.length * 3) / 4), teams.length] : [0, 1, 2, 3, 4].map((i) => Math.round((most * i) / 4));

  return (
    <div className="ficha-chase" style={vars({ "--me": shade(mine), "--rival-line": shade(rival) })}>
      <div className="ficha-chase-read">
        <p><FootballTeamLogo id={mine.id} name={mine.name} size={54} /><b>{mine.places[round]}.º</b><span>{plural(between(mine.points, round, false), "punto", "puntos")}</span></p>
        <p><FootballTeamLogo id={rival.id} name={rival.name} size={54} /><b>{rival.places[round]}.º</b><span>{plural(between(rival.points, round, false), "punto", "puntos")}</span></p>
        <p className="ficha-chase-gap" aria-live={playing ? "off" : "polite"}>
          <strong>{gap === 0 ? "=" : `${gap > 0 ? "+" : "−"}${Math.abs(gap)}`}</strong>
          <span>{gap === 0 ? `Igual que ${rival.short}` : `${Math.abs(gap) === 1 ? "punto" : "puntos"} ${gap > 0 ? "más" : "menos"} que ${rival.short}`} tras {plural(round + 1, "partido", "partidos")}</span>
        </p>
      </div>
      <div className="ficha-chase-bar mk">
        <button type="button" className="mk-btn mk-btn-solid" onClick={play}>{playing ? "Pausar" : "Ver la temporada"}</button>
        <input type="range" min={0} max={last} step={1} value={round} aria-label="Partidos jugados" aria-valuetext={plural(round + 1, "partido", "partidos")} onChange={(e) => go(Number(e.target.value))} />
        <Segmented label="Qué se dibuja" value={mode} onChange={show} options={[["places", "Puesto"], ["points", "Puntos"]]} />
      </div>
      <div className="ficha-chase-plot" ref={host} style={{ height }}>
        <svg width={width} height={height} role="img" aria-label={`${mode === "places" ? "Puesto" : "Puntos"} de los ${teams.length} equipos de ${league} partido a partido. ${mine.name} acaba ${mine.places[last]}.º con ${mine.points[last]} puntos.`}>
          <defs><clipPath id="chase-done"><rect x="0" y="0" width={Math.max(0, x(time))} height={height} /></clipPath></defs>
          {ticks.map((v) => { const at = mode === "places" ? place(v) : point(v); return <g key={v}><path className="ficha-chase-grid" d={`M${box.left} ${at}H${box.right}`} /><text x={box.left - 12} y={at + 5} textAnchor="end">{mode === "places" ? `${v}.º` : v}</text></g>; })}
          {Array.from({ length: last + 1 }, (_, i) => i).filter((i) => i === 0 || ((i + 1) % 5 === 0 && x(i) < box.right - 78)).map((i) => <text key={i} x={x(i)} y={height - 10} textAnchor="middle">{i + 1}</text>)}
          <text x={box.right} y={height - 10} textAnchor="end">partidos</text>
          <g fill="none" strokeLinejoin="round" strokeLinecap="round">
            {front.map((t) => <path key={t.id} d={lines.get(t.id)} stroke={shade(t)} strokeWidth="3" opacity=".28" />)}
            <g clipPath="url(#chase-done)">
              {Object.entries(gaps).map(([side, d]) => <path key={side} className="climb-gap" data-side={side} d={d} stroke="none" opacity={blend} />)}
              {teams.filter((t) => !front.includes(t)).map((t) => <path key={t.id} className="ficha-chase-rest" d={lines.get(t.id)} />)}
              {front.map((t) => <g key={t.id}><path d={lines.get(t.id)} stroke={shade(t)} strokeWidth={t === mine ? 13 : 9} /><path d={lines.get(t.id)} stroke="#fff" strokeWidth={t === mine ? 3.5 : 2} /></g>)}
            </g>
          </g>
        </svg>
        {teams.map((t) => {
          const kind = t === mine ? "me" : t === rival ? "rival" : undefined, size = kind ? 40 : small ? 18 : Math.min(24, Math.round(height / teams.length) - 2);
          return (
            <button
              key={t.id} type="button" data-kind={kind} disabled={t === mine} aria-pressed={t === mine ? undefined : t === rival}
              aria-label={t === mine ? t.name : onMe ? `Seguir a ${t.name}` : `Comparar con ${t.name}`} title={t.name} onClick={() => { if (onMe) { onMe(t.id); setRival(me); } else setRival(t.id); }}
              style={{ transform: `translate(${(x(time) + (kind ? 4 : 14) - 22).toFixed(1)}px, ${(y(t, time) - 22).toFixed(1)}px)` }}
            >
              <FootballTeamLogo id={t.id} name={t.name} size={size} />
            </button>
          );
        })}
      </div>
      <p className="ficha-chase-note">{onMe ? "Pulsa un escudo para seguir a ese equipo; el anterior se queda como rival." : "Pulsa un escudo para compararlo."} Los empates a puntos se deciden por diferencia de goles.</p>
      <details className="chart-data-table"><summary>Ver los valores en tabla</summary><div className="overflow-x-auto"><table>
        <caption className="sr-only">Puesto y puntos de {mine.name} y {rival.name} tras cada partido</caption>
        <thead><tr><th scope="col">Partido</th>{[mine, rival].map((t) => <th key={t.id} scope="col">{t.short}</th>)}</tr></thead>
        <tbody>{mine.places.map((_, i) => <tr key={i}><th scope="row">{i + 1}</th>{[mine, rival].map((t) => <td key={t.id}>{t.places[i]}.º, {t.points[i]} puntos</td>)}</tr>)}</tbody>
      </table></div></details>
    </div>
  );
}
