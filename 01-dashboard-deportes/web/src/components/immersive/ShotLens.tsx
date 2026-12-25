"use client";

import Link from "@/components/Link";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { COMPETITIONS } from "@/lib/competitions";
import { vars } from "@/lib/css-vars";
import { decimal, shirtName, thousands } from "@/lib/es-format";
import type { OneShot } from "@/lib/queries/immersive";
import { lensShots, readLens, type Lens, type LensData, type LensFilter } from "@/lib/shot-lens";
import { RecreationDialog } from "../Recreation";
import { shotDetails } from "../ShotReplay";
import { FootballTeamLogo } from "../TeamCrest";
import { Flap, Segmented } from "./kit";
import { useLoaded } from "./use-shots";

/** Metres shown: the full width of the pitch and a little grass behind the goal. */
const WIDTH = 68, BEHIND = 2.6;
const FEW = 30;
const LINES = "M-34 70V0H34V70M-20.16 0V16.5H20.16V0M-9.16 0V5.5H9.16V0M-7.3 16.5a9.15 9.15 0 0 0 14.6 0";
const STEPS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const BODY = [["", "Todo"], ["right-foot", "Derecha"], ["left-foot", "Izquierda"], ["head", "Cabeza"]] as const;
const PLAY = [["", "Todas las jugadas"], ["open", "Jugada"], ["counter", "Contraataque"], ["corner", "Córner"], ["set", "Falta sacada en corto y banda"], ["free", "Falta directa"], ["penalty", "Penalti"]] as const;
const readJson = <T,>(response: Response): Promise<T> => response.json();
const readData = readJson<LensData>, readShot = readJson<OneShot>;

function draw(canvas: HTMLCanvasElement, data: LensData | null, shots: number[], lit: number[]) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width) return;
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const g = canvas.getContext("2d")!;
  const scale = canvas.width / WIDTH;
  g.setTransform(scale, 0, 0, scale, canvas.width / 2, BEHIND * scale);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = i % 2 ? "#2f7a49" : "#2a7043";
    g.fillRect(-WIDTH / 2, -BEHIND + i * 5, WIDTH, 5.1);
  }
  g.strokeStyle = "#f3f7f0";
  g.lineWidth = 0.16;
  g.stroke(new Path2D(LINES));
  g.lineWidth = 0.4;
  g.stroke(new Path2D("M-3.66 0V-2H3.66V0"));
  if (!data) return;
  const bottom = canvas.height / scale;
  // Few shots left by the filters are drawn bigger: they are the subject now.
  const size = (width < 600 ? 1.6 : 1) * (shots.length < 1500 ? 1.7 : 1);
  for (const goals of [false, true]) {
    g.fillStyle = goals ? "#ffd35a" : "#ffffff70";
    g.beginPath();
    const radius = (goals ? 0.19 : 0.12) * size;
    for (const i of shots) {
      if (i < data.goals !== goals) continue;
      const x = data.x[i] / 100, y = data.y[i] / 100;
      if (y > bottom) continue;
      g.moveTo(x + radius, y);
      g.arc(x, y, radius, 0, 6.29);
    }
    g.fill();
  }
  // The way in of every goal of the circle.
  g.strokeStyle = "#ffd35a";
  g.lineWidth = 0.05;
  g.globalAlpha = Math.max(0.16, Math.min(0.75, 14 / Math.max(1, lit.length)));
  g.beginPath();
  for (const i of lit) {
    const mouth = data.mouth[i];
    if (!mouth) continue;
    g.moveTo(data.x[i] / 100, data.y[i] / 100);
    g.lineTo(mouth[0] / 100, 0);
  }
  g.stroke();
  g.globalAlpha = 1;
}

const percent = (goals: number, shots: number) => (shots ? Math.round((goals / shots) * 100) : 0);

/** Counts the real shots inside a circle: how many went in, who scored them and where. */
export function ShotLens({ season, league, leagueName }: { season: number; league: string; leagueName: string }) {
  const loaded = useLoaded(`/api/shots/football/${season}/lupa`, readData);
  const data = loaded.state === "ready" ? loaded.data : null;
  const canvas = useRef<HTMLCanvasElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<LensFilter>({ league: "", team: null, body: "", play: "" });
  // Moving the mouse only previews: the way to the buttons must not change the place.
  const [chosen, setChosen] = useState({ x: 0, y: 13 }), [seen, setSeen] = useState<{ x: number; y: number } | null>(null);
  const [radius, setRadius] = useState(3), [other, setOther] = useState<Lens | null>(null), [playing, setPlaying] = useState<number | null>(null);
  const at = seen ?? chosen;
  const shots = useMemo(() => (data ? lensShots(data, filter) : []), [data, filter]);
  const reading = useMemo(() => (data ? readLens(data, shots, { ...at, radius }) : null), [data, shots, at, radius]);
  const rival = useMemo(() => (data && other ? readLens(data, shots, other) : null), [data, shots, other]);
  const lit = reading?.goals;
  useEffect(() => {
    const element = canvas.current!;
    const observer = new ResizeObserver(() => draw(element, data, shots, lit ?? []));
    observer.observe(element);
    return () => observer.disconnect();
  }, [data, shots, lit]);
  const clamp = (x: number, y: number) => {
    const box = field.current!, depth = (box.clientHeight / box.clientWidth) * WIDTH - BEHIND - 1;
    return { x: Math.max(-33, Math.min(33, x)), y: Math.max(0.5, Math.min(depth, y)) };
  };
  const point = (e: PointerEvent) => {
    const box = field.current!.getBoundingClientRect(), scale = WIDTH / box.width;
    return clamp((e.clientX - box.left) * scale - WIDTH / 2, (e.clientY - box.top) * scale - BEHIND);
  };
  const key = (e: KeyboardEvent) => {
    const step = STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    setSeen(null);
    setChosen(clamp(at.x + step[0], at.y + step[1]));
  };

  const clip = playing === null || !data ? null : `/api/shots/football/${season}/remate/${data.matches[data.match[playing]][0]}?n=${data.n[playing]}`;
  const goal = useLoaded(clip, readShot), play = goal.state === "ready" ? goal.data : null;
  const another = () => {
    const list = reading?.goals.filter((i) => data!.mouth[i] && i !== playing) ?? [];
    if (list.length) setPlaying(list[Math.floor(Math.random() * list.length)]);
  };
  const clubs = useMemo(() => (data ? data.teams.map((t, id) => ({ ...t, id })).filter((t) => t.league === league).sort((a, b) => a.short.localeCompare(b.short, "es")) : []), [data, league]);
  const place = (lens: { x: number; y: number }) => `translate(${((lens.x + WIDTH / 2) / WIDTH) * 100}cqw, ${((lens.y + BEHIND) / WIDTH) * 100}cqw)`;
  const share = reading ? percent(reading.goals.length, reading.shots) : 0, before = rival ? percent(rival.goals.length, rival.shots) : 0;
  const gained = reading?.expected == null ? null : reading.goals.length - reading.expected;
  const mouths = reading && data ? reading.goals.flatMap((i) => (data.mouth[i] ? [data.mouth[i]!] : [])) : [];
  const versus = !reading || !rival ? "" : !reading.shots || !rival.shots ? "En uno de los dos sitios no ha tirado nadie."
    : share === before ? "Entran igual desde los dos sitios."
    : before && share ? `Desde ${share > before ? "aquí" : "el otro sitio"} entran ${decimal(Math.max(share, before) / Math.min(share, before), 1)} veces más.`
    : `Desde ${share > before ? "el otro sitio" : "aquí"} no ha entrado ninguno.`;
  return (
    <section id="lupa" className="mk-lens" data-chosen={seen === null || undefined}>
      <div className="lens-bar">
        <label><span className="sr-only">De quién</span><select value={filter.team !== null ? String(filter.team) : filter.league} onChange={(e) => {
          const team = /^\d+$/.test(e.target.value);
          setFilter({ ...filter, team: team ? Number(e.target.value) : null, league: team ? "" : e.target.value });
        }}>
          <option value="">Las {COMPETITIONS.length} ligas</option>
          <option value={league}>{leagueName}</option>
          <optgroup label="Solo un equipo">{clubs.map((t) => <option key={t.id} value={t.id}>{t.short}</option>)}</optgroup>
        </select></label>
        <Segmented label="Con qué" value={filter.body} onChange={(body) => setFilter({ ...filter, body })} options={BODY} />
        <label><span className="sr-only">En qué jugada</span><select value={filter.play} onChange={(e) => setFilter({ ...filter, play: e.target.value as LensFilter["play"] })}>
          {PLAY.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label className="mk-range"><span>Lupa de {decimal(radius, 1)} m</span><input type="range" min={1} max={8} step={0.5} value={radius} onChange={(e) => setRadius(Number(e.target.value))} /></label>
      </div>
      <div
        className="mk-lens-field" ref={field} tabIndex={0} role="application"
        aria-label="Campo con todos los tiros. Mueve la lupa con las flechas."
        onPointerMove={(e) => { if (e.pointerType === "mouse") setSeen(point(e)); else if (e.pressure > 0) setChosen(point(e)); }}
        onPointerDown={(e) => { setChosen(point(e)); if (e.pointerType !== "mouse") setSeen(null); }}
        onPointerLeave={() => setSeen(null)} onKeyDown={key}
      >
        <canvas ref={canvas} />
        <i className="mk-lens-ring" style={{ transform: place(at), ...vars({ "--r": `${(radius / WIDTH) * 100}cqw` }) }} />
        {seen && <i className="lens-mark" style={{ transform: place(chosen), ...vars({ "--r": `${(radius / WIDTH) * 100}cqw` }) }} />}
        {other && <i className="lens-mark" data-other style={{ transform: place(other), ...vars({ "--r": `${(other.radius / WIDTH) * 100}cqw` }) }}><b>{before} %</b></i>}
      </div>
      <div className="mk-reading">
        <h2>¿Cuántos entran desde aquí?</h2>
        <p className="mk-figure" role="status">
          <span>
            {String(share).padStart(2, "0").split("").map((c, i) => <Flap key={i} value={c} motion={false} />)}
            <i>%</i>
          </span>
          {loaded.state === "loading" ? "Cargando los tiros de la temporada…"
            : loaded.state === "failed" ? "No se han podido cargar los tiros. Recarga la página para intentarlo otra vez."
            : reading?.shots ? (
              <>
                De <b>{thousands(reading.shots)}</b> {reading.shots === 1 ? "tiro" : "tiros"}, <b>{thousands(reading.goals.length)}</b> {reading.goals.length === 1 ? "acabó" : "acabaron"} en gol.
                {gained !== null && reading.shots >= FEW && <> Lo normal eran <b>{decimal(reading.expected!, 0)}</b>{Math.abs(gained) < 1 ? ", así que va clavado." : gained > 0 ? ": entran más de la cuenta." : ": entran menos de la cuenta."}</>}
                {reading.shots < FEW && " Son pocos para fiarse."}
              </>
            ) : "Desde ahí no ha tirado nadie."}
        </p>
        {other && rival && <p className="lens-versus"><b>{share} %</b> contra <b>{before} %</b>. {versus}</p>}
        <div className="lens-do">
          <button type="button" className="mk-btn mk-btn-solid" disabled={!mouths.length} onClick={another}>Ver un gol desde aquí</button>
          <button type="button" className="mk-btn" aria-pressed={other !== null} disabled={!data} onClick={() => setOther(other ? null : { ...chosen, radius })}>{other ? "Dejar de comparar" : "Comparar con otro sitio"}</button>
        </div>
        <p className="lens-hint">{other ? "Ahora mueve la lupa a otro sitio." : "Pulsa en el campo para dejar la lupa ahí."}</p>
      </div>
      <div className="lens-more">
        <div className="lens-goal">
          <h3>Por dónde entran</h3>
          <svg viewBox="-4.6 -2.95 9.2 3.35" role="img" aria-label={`Portería vista de frente con ${mouths.length} ${mouths.length === 1 ? "gol" : "goles"}`}>
            <path className="lens-net" d={`${Array.from({ length: 14 }, (_, i) => `M${(-3.66 + ((i + 1) * 7.32) / 15).toFixed(2)} 0V-2.44`).join("")}${[0.49, 0.98, 1.46, 1.95].map((h) => `M-3.66 ${-h}H3.66`).join("")}`} />
            <path className="lens-grass" d="M-4.6 0H4.6" />
            {mouths.map(([x, z], i) => <circle key={i} cx={x / 100} cy={-z / 100} r={mouths.length > 150 ? 0.07 : 0.11} />)}
            <path className="lens-frame" d="M-3.66 0V-2.44H3.66V0" />
          </svg>
        </div>
        <div className="lens-who">
          <h3>Quién marca más desde aquí</h3>
          {data && reading?.scorers.length ? <ol>{reading.scorers.slice(0, 5).map((p) => {
            const [id, name] = data.players[p.player], first = reading.goals.find((i) => data.player[i] === p.player)!, [, home, away] = data.matches[data.match[first]], team = data.teams[data.kind[first] & 1 ? home : away];
            return <li key={p.player}><Link href={`/${team.league}/${season}/jugador/${id}`}><FootballTeamLogo id={team.localId} name={team.name} size={26} /><span>{shirtName(name)}</span><b>{p.goals}</b><small>de {p.shots} {p.shots === 1 ? "tiro" : "tiros"}</small></Link></li>;
          })}</ol> : <p>{data ? "Nadie ha marcado desde ahí." : ""}</p>}
        </div>
      </div>
      {play && (
        <RecreationDialog
          open={playing !== null} onClose={() => setPlaying(null)} shot={play.shot}
          title={play.player || "Gol"} subtitle={`${play.home.short} ${play.score[0]}–${play.score[1]} ${play.away.short}, minuto ${play.shot.minute}`}
          team={{ id: (play.shot.home ? play.home : play.away).localId, name: (play.shot.home ? play.home : play.away).name }}
          rival={{ id: (play.shot.home ? play.away : play.home).localId, name: (play.shot.home ? play.away : play.home).name }}
          facts={shotDetails(play.shot, "provider", null, null).rows.slice(2)}
          nav={<button type="button" className="mk-btn" onClick={another}>Otro gol desde aquí</button>}
        />
      )}
    </section>
  );
}
