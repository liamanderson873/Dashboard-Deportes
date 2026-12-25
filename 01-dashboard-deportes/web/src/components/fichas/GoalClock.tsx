"use client";

import Link from "@/components/Link";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { clubColor, onDark } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { shirtName } from "@/lib/es-format";
import { HALF, placeGoals, sliceLabel, SLICES, stretchOf, type GoalClockData, type PlacedGoal } from "@/lib/goal-clock";
import { Flaps, useMotionOn } from "../immersive/kit";
import { useRoom } from "../immersive/use-width";
import { FootballTeamLogo } from "../TeamCrest";

/** Units of the drawing: the rim, and where the piles start for the league and for one club. */
const RIM = 330, LEAGUE = 172, CLUB = 214;
const STRETCHES = [["Al empezar", 0, 14], ["Antes del descanso", 40, HALF - 1], ["Al volver", HALF, HALF + 9], ["En el último cuarto", HALF + 30, HALF + 44], ["En el descuento", HALF + 45, SLICES - 1]] as const;
const angle = (slice: number) => (slice / SLICES) * 2 * Math.PI - Math.PI / 2;
const spot = (slice: number, r: number) => [Math.cos(angle(slice)) * r, Math.sin(angle(slice)) * r].map((v) => v.toFixed(1)).join(" ");
/** Slice of a ring between two radii. */
const wedge = (from: number, to: number, r: number, R: number) => {
  const long = to + 1 - from > SLICES / 2 ? 1 : 0;
  return `M${spot(from, r)}L${spot(from, R)}A${R} ${R} 0 ${long} 1 ${spot(to + 1, R)}L${spot(to + 1, r)}A${r} ${r} 0 ${long} 0 ${spot(from, r)}Z`;
};
/** The server and the browser do not agree on the last decimals of a cosine. */
const round = (v: number) => Math.round(v * 10) / 10;
const HOURS = [0, 15, 30, 45, HALF + 15, HALF + 30, HALF + 45];

/** The dial of a match with every goal of the season on the minute it was scored. */
export function GoalClock({ data, base, league }: { data: GoalClockData; base: string; league: string }) {
  const motion = useMotionOn();
  const [club, setClub] = useState<number | null>(null), [[from, to], setStretch] = useState<readonly [number, number]>([STRETCHES[3][1], STRETCHES[3][2]]);
  const [seen, setSeen] = useState<number | null>(null), [picked, setPicked] = useState<number | null>(null), [turning, setTurning] = useState<number | null>(null);
  const placed = useMemo(() => placeGoals(data, club), [data, club]);
  const floor = club === null ? LEAGUE : CLUB, tallest = Math.max(4, ...placed.map((g) => g.level + 1)), gap = Math.min(club === null ? 15 : 19, (RIM - 8 - floor) / tallest);
  const inward = (g: PlacedGoal) => club !== null && g.loser === club;
  const place = (g: PlacedGoal) => { const r = floor + (inward(g) ? -1 : 1) * (gap * (g.level + 0.5) + 6), a = angle(g.slice + 0.5); return [Math.cos(a) * r, Math.sin(a) * r].map(round); };
  const colours = useMemo(() => data.teams.map((t) => onDark(clubColor("football", { id: t.localId, name: t.name }) ?? "#8b929a")), [data]);
  const now = useMemo(() => stretchOf(placed, from, to), [placed, from, to]);
  const mine = club === null ? now.goals : now.goals.filter((g) => g.scorer === club), against = now.goals.length - mine.length;
  const all = club === null ? placed.length : placed.filter((g) => g.scorer === club).length;
  const goal = placed.find((g) => g.index === (seen ?? picked)) ?? null, size = Math.min(gap * 0.44, 8);

  const wide = to - from, room = useRoom(300, 380, 640), face = useRef<SVGSVGElement>(null), held = useRef(false);
  const aim = (middle: number) => { const start = Math.max(0, Math.min(SLICES - 1 - wide, Math.round(middle - wide / 2))); setStretch([start, start + wide]); };
  const read = (e: PointerEvent<SVGSVGElement>) => {
    const box = face.current!.getBoundingClientRect(), k = (RIM * 2 + 20) / box.width;
    const x = (e.clientX - box.left) * k - RIM - 10, y = (e.clientY - box.top) * k - RIM - 10;
    const near = placed.map((g) => { const [gx, gy] = place(g); return { g, far: Math.hypot(gx - x, gy - y) }; }).sort((a, b) => a.far - b.far)[0];
    return { slice: (((Math.atan2(y, x) + Math.PI / 2) / (2 * Math.PI) + 1) % 1) * SLICES, near: near && near.far < Math.max(12, k * (e.pointerType === "touch" ? 18 : 9)) ? near.g : null, dead: Math.hypot(x, y) < 60 };
  };
  useEffect(() => {
    if (turning === null) return;
    let frame = 0, last = 0, at = 0;
    const tick = (time: number) => {
      at += last ? Math.min(0.1, (time - last) / 1000) * 13 : 0;
      last = time;
      if (at >= SLICES) { setTurning(null); return; }
      setTurning(at);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // It only starts and stops here; each step keeps its own count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turning === null]);

  const slices = useMemo(() => {
    const groups = Array.from({ length: SLICES }, () => [] as PlacedGoal[]);
    for (const g of placed) groups[g.slice].push(g);
    return groups;
  }, [placed]);
  const team = (id: number) => data.teams[id];
  const line = (g: PlacedGoal) => {
    const [minute, added, match, , own, player] = data.goals[g.index], m = data.matches[match];
    return { player: player ? shirtName(player) : "Gol", own: own === 1, minute: added ? `${minute}+${added}′` : `${minute}′`, score: `${team(m.home).short} ${m.score[0]}–${m.score[1]} ${team(m.away).short}`, href: `${base}/partido/${m.id}` };
  };
  const shown = goal && line(goal), many = (n: number) => `${n} ${n === 1 ? "gol" : "goles"}`;
  const stretch = `del ${sliceLabel(from)} al ${sliceLabel(to)}`;
  const scorers = (list: PlacedGoal[]) => {
    const counts = new Map<string, number>();
    for (const g of list) { const [, , , , own, player] = data.goals[g.index]; if (!own && player) counts.set(player, (counts.get(player) ?? 0) + 1); }
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5);
  };
  const clubs = (title: string, list: { id: number; goals: number }[], none: string) => (
    <div>
      <h3>{title}</h3>
      {list.length ? <ol>{list.slice(0, 5).map(({ id, goals }) => <li key={id}><button type="button" onClick={() => { setClub(id); setPicked(null); }}><FootballTeamLogo id={team(id).localId} name={team(id).name} size={28} /><span>{team(id).short}</span><i style={vars({ "--w": goals / list[0].goals, "--c": colours[id] })} /><b>{goals}</b></button></li>)}</ol> : <p>{none}</p>}
    </div>
  );
  const people = scorers(mine);
  return (
    <div className="ficha-compare clock" style={vars({ "--me": club === null ? "#ffd35a" : colours[club] })}>
      <div className="cross-bar">
        <label><span>De quién</span><select value={club ?? ""} onChange={(e) => { setClub(e.target.value === "" ? null : Number(e.target.value)); setPicked(null); }}>
          <option value="">Toda la liga</option>
          {[...data.teams].sort((a, b) => a.short.localeCompare(b.short, "es")).map((t) => <option key={t.id} value={t.id}>{t.short}</option>)}
        </select></label>
        <div className="cross-asks" role="group" aria-label="Tramos del partido">
          {STRETCHES.map(([name, a, b]) => <button key={name} type="button" aria-pressed={from === a && to === b} onClick={() => setStretch([a, b])}>{name}</button>)}
        </div>
      </div>
      <div className="clock-stage">
        <div className="clock-face" style={{ maxWidth: room }}>
          <svg
            ref={face} viewBox={`${-RIM - 10} ${-RIM - 10} ${RIM * 2 + 20} ${RIM * 2 + 20}`} role="img"
            aria-label={`Los ${placed.length} goles ${club === null ? `de ${league}` : `de los partidos de ${team(club).short}`} en el minuto en que cayeron. ${stretch}: ${many(mine.length)}`}
            onPointerDown={(e) => {
              const { near, slice, dead } = read(e);
              if (near) return setPicked(near.index === picked ? null : near.index);
              if (dead) return;
              held.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              aim(slice);
            }}
            onPointerMove={(e) => { const at = read(e); if (held.current) aim(at.slice); else if (e.pointerType === "mouse") setSeen(at.near?.index ?? null); }}
            onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }} onPointerLeave={() => setSeen(null)}
          >
            <circle className="clock-disc" r={RIM + 6} />
            <path className="clock-added" d={`${wedge(45, HALF - 1, floor, RIM)}${wedge(HALF + 45, SLICES - 1, floor, RIM)}`} />
            <path className="clock-stretch" d={wedge(from, to, club === null ? floor : floor - 74, RIM)} />
            <circle className="clock-ring" r={floor} />
            {HOURS.map((h) => <path key={h} className="clock-hour" d={`M${spot(h, floor - 8)}L${spot(h, RIM)}`} />)}
            {slices.map((goals, s) => goals.length > 0 && (
              <g key={s} data-in={(s >= from && s <= to) || undefined} data-later={(turning !== null && s > turning) || undefined}>
                {goals.map((g) => { const [x, y] = place(g); return <circle key={g.index} cx={x} cy={y} r={round(size)} fill={inward(g) ? "#0d1712" : colours[g.scorer]} stroke={inward(g) ? colours[g.scorer] : "#0a140f"} strokeWidth={inward(g) ? 2.4 : 1} />; })}
              </g>
            ))}
            {goal && (() => { const [x, y] = place(goal); return <circle className="clock-goal" cx={x} cy={y} r={size + 5} />; })()}
            {HOURS.map((h) => { const label = h === 0 ? "0" : h === 45 ? "45" : sliceLabel(h - 1).replace("′", ""), a = angle(h), r = floor - (club === null ? 24 : 92); return <text key={h} x={round(Math.cos(a) * r)} y={round(Math.sin(a) * r + 6)} textAnchor="middle">{label}</text>; })}
            <path className="clock-hand" d={`M${spot(turning ?? (from + to + 1) / 2, club === null ? 118 : 104)}L${spot(turning ?? (from + to + 1) / 2, RIM + 4)}`} />
          </svg>
          <div className="clock-centre" aria-live="polite">
            {shown ? <><b>{shown.minute}</b><strong>{shown.player}{shown.own && " (p. p.)"}</strong><span>{shown.score}</span></> : <><b>{sliceLabel(from)}</b><span>a</span><b>{sliceLabel(to)}</b></>}
          </div>
        </div>
        <div className="clock-side">
          <p className="clock-figure"><b className="clock-flaps"><Flaps text={String(mine.length).padStart(2, "0")} motion={motion} /></b><span>{mine.length === 1 ? "gol" : "goles"} {stretch}. {all > 0 && <>Son <b>{Math.round((mine.length / all) * 100)} de cada 100</b>{club === null ? "" : " de los suyos"}.</>}{club !== null && <> Encaja <b>{against}</b>.</>}</span></p>
          {shown && picked !== null && <p className="clock-pick"><span><b>{shown.player}</b>, {shown.minute}. {shown.score}</span><Link href={shown.href}>Abrir el partido</Link></p>}
          <div className="clock-lists">
            {club === null ? <>{clubs("Quién marca más", now.scored, "Nadie ha marcado en ese tramo.")}{clubs("Quién encaja más", now.conceded, "Nadie ha encajado en ese tramo.")}</> : <>
              <div><h3>Quién los marca</h3>{people.length ? <ol className="clock-people">{people.map(([name, n]) => <li key={name}><span>{shirtName(name)}</span><b>{n}</b></li>)}</ol> : <p>No ha marcado en ese tramo.</p>}</div>
              {clubs("Quién le marca", now.scored.filter((t) => t.id !== club), "No ha encajado en ese tramo.")}
            </>}
          </div>
          <label className="clock-width"><span>Ancho del tramo: {wide + 1} {wide ? "minutos" : "minuto"}</span><input type="range" min={1} max={45} value={wide + 1} onChange={(e) => { const next = Number(e.target.value) - 1, start = Math.max(0, Math.min(SLICES - 1 - next, Math.round((from + to - next) / 2))); setStretch([start, start + next]); }} /></label>
          <label className="clock-width"><span>Momento del partido</span><input type="range" min={0} max={SLICES - 1 - wide} value={from} aria-valuetext={`${stretch}, ${many(mine.length)}`} onChange={(e) => setStretch([Number(e.target.value), Number(e.target.value) + wide])} /></label>
          {motion && <button type="button" className="mk-btn" onClick={() => setTurning(turning === null ? 0 : null)}>{turning === null ? "Dar la vuelta entera" : "Parar"}</button>}
        </div>
      </div>
      <p className="ficha-chase-note">Cada punto es un gol de esta temporada, con el color de quien lo marca. {club === null ? "Pulsa uno para ver de quién es, o arrastra la aguja para cambiar de tramo." : "Hacia fuera los que marca y hacia dentro, huecos, los que encaja."} El descuento de cada parte tiene su propio hueco.</p>
    </div>
  );
}
