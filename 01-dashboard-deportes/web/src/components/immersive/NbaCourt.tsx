"use client";

import { AnimatePresence, motion as m } from "motion/react";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { decimal, share, thousands } from "@/lib/es-format";
import { chanceFrom, courtAreas, courtShots, hexagons, pointsPerShot, type CourtShot, type Hexagon } from "@/lib/nba-court";
import type { NbaPlayerShot, NbaShooter } from "@/lib/queries/immersive";
import { Flaps, Segmented, useMotionOn } from "./kit";
import { useLoaded, useShotCloud } from "./use-shots";

const VIEW = "-25.5 -5.75 51 36.5";
const ROUND = 10;
/** Fewer shots than this and the accuracy of a spot is noise. */
const ENOUGH = 12;
const SPOTS: [string, number, number][] = [
  ["Bajo el aro", 1.5, 1.5], ["Tiro libre", 0, 14], ["Triple de esquina", 22.8, 3], ["Triple frontal", 0, 25],
];
const SCALE = [
  ["#2a66b8", "menos de 0,80", 0.8], ["#93b2d8", "0,80 a 0,97", 0.98], ["#c9cdc9", "0,98 a 1,11", 1.12],
  ["#e8b48c", "1,12 a 1,27", 1.28], ["#c2570c", "1,28 o más", Infinity],
] as const;
const AREA = { rim: "Bajo el aro", three: "Triple", other: "Otros tiros de dos" };
const START = "Toca la pista para tirar. Tienes diez tiros.";
type View = "shoot" | "zones" | "players";

const Lines = ({ color = "#fff" }: { color?: string }) => (
  <g fill="none" stroke={color} strokeWidth=".2" pointerEvents="none">
    <path d="M-25 30.5V-5.25h50V30.5M-22-5.25V8.95A23.75 23.75 0 0 0 22 8.95V-5.25M-8-5.25v19H8v-19M-6 13.75a6 6 0 0 0 12 0M-3-1.25h6M-4 0a4 4 0 0 0 8 0" />
    <circle r=".75" stroke="#e4572e" strokeWidth=".3" />
  </g>
);
const Floor = () => (
  <>
    <rect x="-25" y="-5.25" width="50" height="36" fill="#d9a466" />
    <path d="M-8-5.25v19H8v-19z" fill="#b5502f" />
    <Lines />
  </>
);

export function NbaCourt({ season, shooters }: { season: number; shooters: NbaShooter[] }) {
  const [view, setView] = useState<View>("shoot");
  const loaded = useShotCloud(`/api/shots/nba/${season}`);
  const shots = useMemo(() => (loaded.state === "ready" ? courtShots(loaded.data) : []), [loaded]);
  const average = useMemo(() => pointsPerShot(shots), [shots]);
  const options: [View, string][] = [["shoot", "Tira tú"], ["zones", "Zonas"], ["players", "Jugadores"]];
  return (
    <section id="tira" className="mk mb-8" data-tone="nba">
      <div className="mk-panel mk-court-panel">
        <Segmented label="Qué ver en la pista" value={view} onChange={setView} options={shooters.length ? options : options.slice(0, 2)} />
        {loaded.state === "loading" ? <p className="mk-note" role="status">Cargando los tiros de la temporada…</p>
          : loaded.state === "failed" ? <p className="mk-note">No se han podido cargar los tiros. Recarga la página para intentarlo otra vez.</p>
          : !shots.length ? <p className="mk-note">Todavía no hay tiros con posición en esta temporada.</p>
          : (
            <div className="mk-court-grid">
              {view === "shoot" ? <ShootAround shots={shots} average={average} />
                : view === "zones" ? <Zones shots={shots} />
                : <Shooters season={season} shooters={shooters} average={average} />}
            </div>
          )}
      </div>
    </section>
  );
}

type Attempt = { x: number; y: number; made: boolean; value: number; chance: number };
/** Ten shots whose luck uses the real accuracy of each spot. */
function ShootAround({ shots, average }: { shots: CourtShot[]; average: number }) {
  const motion = useMotionOn();
  const court = useRef<SVGSVGElement>(null);
  const ball = useRef<SVGGElement>(null);
  const shadow = useRef<SVGEllipseElement>(null);
  const frame = useRef(0);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [flying, setFlying] = useState(false);
  const [message, setMessage] = useState(START);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const over = attempts.length >= ROUND;
  const points = attempts.reduce((sum, a) => sum + (a.made ? a.value : 0), 0);
  const expected = attempts.reduce((sum, a) => sum + a.chance * a.value, 0);
  const last = attempts.at(-1);

  const shoot = (x: number, y: number) => {
    if (flying || over) return;
    const spot = chanceFrom(shots, x, y);
    if (spot.shots < ENOUGH) {
      setMessage("Desde ahí casi nadie tira en la NBA. Prueba más cerca.");
      return;
    }
    const attempt: Attempt = { x, y, made: Math.random() < spot.chance, value: spot.value, chance: spot.chance };
    const land = () => {
      setFlying(false);
      setAttempts((list) => [...list, attempt]);
      setMessage(`${attempt.made ? `Dentro, ${attempt.value} puntos` : "Fuera"}. Desde ahí entra el ${share(spot.chance)}.`);
    };
    if (!motion) return land();
    court.current!.scrollIntoView({ block: "nearest", behavior: "smooth" });
    setFlying(true);
    const far = Math.hypot(x, y), duration = 620 + far * 16;
    const away = Math.atan2(y || 1, x) + (Math.random() - 0.5) * 1.6;
    let start = 0;
    const fly = (now: number) => {
      start ||= now;
      const t = now - start;
      const u = Math.min(1, t / duration), height = Math.sin(u * Math.PI);
      if (u < 1) {
        const cx = x * (1 - u), cy = y * (1 - u);
        ball.current?.setAttribute("transform", `translate(${cx} ${cy - height * (2.5 + far * 0.16)}) rotate(${u * 540}) scale(${1 + height * 0.7})`);
        shadow.current?.setAttribute("cx", String(cx));
        shadow.current?.setAttribute("cy", String(cy));
      } else {
        const bounce = attempt.made ? 1 : Math.min(1, (t - duration) / 330);
        if (bounce >= 1) return land();
        ball.current?.setAttribute("transform", `translate(${Math.cos(away) * bounce * 5} ${Math.sin(away) * bounce * 5 - Math.sin(bounce * Math.PI) * 2}) rotate(${540 - bounce * 200}) scale(${1 - bounce * 0.1})`);
      }
      frame.current = requestAnimationFrame(fly);
    };
    frame.current = requestAnimationFrame(fly);
  };
  const touch = (e: MouseEvent) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(court.current!.getScreenCTM()!.inverse());
    shoot(p.x, p.y);
  };
  return (
    <>
      <figure className="mk-court-figure mk-court">
        <svg ref={court} viewBox={VIEW} onClick={touch} style={{ cursor: flying || over ? "default" : "crosshair" }} role="img" aria-label="Media pista. Toca un punto para tirar o usa los botones.">
          <Floor />
          {attempts.map((a, i) => (
            <g key={i} transform={`translate(${a.x} ${a.y})`} stroke={a.made ? "#0b5c37" : "#7d1d12"} strokeWidth=".42" fill="none">
              {a.made ? <circle r=".9" fill="#fff" /> : <path d="M-.7-.7l1.400 1.400M.7-.7l-1.400 1.400" />}
            </g>
          ))}
          {flying && (
            <>
              <ellipse ref={shadow} rx=".9" ry=".5" fill="#0005" cx="99" />
              <g ref={ball} transform="translate(99 0)">
                <circle r="1.15" fill="#d9682b" stroke="#2b120a" strokeWidth=".14" />
                <path d="M-1.15 0h2.3M0-1.15v2.3M-.8-.82q.8.82 0 1.64M.8-.82q-.8.82 0 1.64" fill="none" stroke="#2b120a" strokeWidth=".14" />
              </g>
            </>
          )}
          <AnimatePresence>
            {!flying && last?.made && (
              <m.text
                key={attempts.length} x="0" y="-1.6" textAnchor="middle" fontSize="4" fontWeight="800" fontStyle="italic" fill="#fff" stroke="#3b1c10" strokeWidth=".7" paintOrder="stroke"
                initial={motion ? { y: 3, opacity: 0 } : false} animate={{ y: 6.5, opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0 } }}
              >
                +{last.value}
              </m.text>
            )}
          </AnimatePresence>
        </svg>
      </figure>
      <div className="mk-reading mk-court-side">
        <h2>Tira tú</h2>
        <p className="mk-figure">
          <span><Flaps text={String(points).padStart(2, "0")} motion={motion} /></span>puntos con {attempts.length} de {ROUND} tiros
        </p>
        <p role="status" className="mk-shot-message">
          {over
            ? `Con esos sitios, un jugador medio haría ${decimal(expected, 1)} puntos. ${points > expected + 0.5 ? "Has hecho más." : points < expected - 0.5 ? "Has hecho menos." : "Has hecho lo mismo."}`
            : message}
        </p>
        {over ? (
          <button type="button" className="mk-btn mk-btn-solid" onClick={() => { setAttempts([]); setMessage(START); }}>Otra ronda</button>
        ) : (
          <div className="mk-btn-row">
            {SPOTS.map(([label, x, y]) => (
              <button key={label} type="button" className="mk-btn" disabled={flying} onClick={() => shoot(x + (Math.random() - 0.5) * 2.2, y + (Math.random() - 0.3) * 1.6)}>{label}</button>
            ))}
          </div>
        )}
        <p className="mk-note">El azar usa el porcentaje real de acierto de esa zona. La media de la NBA es {decimal(average)} puntos por tiro.</p>
      </div>
    </>
  );
}

const corners = (cell: Hexagon) => {
  const size = 0.97 * Math.min(1, 0.34 + 0.66 * Math.sqrt(cell.shots / 190));
  return Array.from({ length: 6 }, (_, k) => {
    const angle = (k * Math.PI) / 3 + Math.PI / 6;
    return `${(cell.x + Math.cos(angle) * size).toFixed(2)},${(cell.y + Math.sin(angle) * size).toFixed(2)}`;
  }).join(" ");
};
const colorFor = (perShot: number) => SCALE.find(([, , to]) => perShot < to)![0];

function Zones({ shots }: { shots: CourtShot[] }) {
  const cells = useMemo(() => hexagons(shots), [shots]);
  const areas = useMemo(() => courtAreas(shots), [shots]);
  const [picked, setPicked] = useState<Hexagon | null>(null);
  return (
    <>
      <figure className="mk-court-figure">
        <svg viewBox={VIEW} role="img" aria-label="Media pista de la NBA: puntos por tiro en cada zona">
          {cells.map((cell) => (
            <polygon key={`${cell.x},${cell.y}`} points={corners(cell)} fill={colorFor(cell.points / cell.shots)} onPointerEnter={() => setPicked(cell)} onClick={() => setPicked(cell)} />
          ))}
          <g strokeOpacity=".55"><Lines color="#121418" /></g>
        </svg>
        <figcaption>
          {picked
            ? <><b>{decimal(picked.points / picked.shots)} puntos por tiro</b> en esta zona, con {thousands(picked.shots)} tiros.</>
            : "Pasa por encima de la pista para ver cada zona. El tamaño indica cuántos tiros hay."}
        </figcaption>
        <ul className="mk-scale" aria-label="Puntos por tiro">
          {SCALE.map(([color, label]) => <li key={label}><i style={{ background: color }} />{label}</li>)}
        </ul>
      </figure>
      <div>
        <h2>Qué tiros valen la pena</h2>
        <p className="mk-note">Puntos que da de media cada tiro. Un triple entra menos, pero vale tres puntos.</p>
        <table className="mk-zones">
          <tbody>
            {areas.filter((a) => a.shots).map((a) => (
              <tr key={a.area}>
                <th scope="row">{AREA[a.area]}<small>{thousands(a.shots)} tiros, entra el {share(a.made / a.shots)}</small></th>
                <td>{decimal(a.perShot)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

const readShots = async (response: Response): Promise<NbaPlayerShot[]> => (await response.json()).shots;
function Shooters({ season, shooters, average }: { season: number; shooters: NbaShooter[]; average: number }) {
  const motion = useMotionOn();
  const [i, setI] = useState(0);
  const player = shooters[i];
  const loaded = useLoaded(`/api/shots/nba/${season}/player/${player.id}`, readShots);
  const marks = loaded.state === "ready" ? [...loaded.data].sort((a, b) => a[2] - b[2]) : [];
  const taken = player.twos[1] + player.threes[1];
  const figures = [["De dos", player.twos], ["Triples", player.threes]] as const;
  return (
    <>
      <figure className="mk-court-figure mk-court">
        <svg viewBox={VIEW} role="img" aria-label={`Tiros de ${player.name}: ${player.twos[0] + player.threes[0]} dentro de ${taken}`}>
          <Floor />
          <m.g key={`${player.id}-${loaded.state}`} initial={motion ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
            {marks.map(([x, y, made], k) => <circle key={k} cx={x} cy={y} r=".38" fill={made ? "#fff" : "#3b1c10"} fillOpacity={made ? 0.95 : 0.55} />)}
          </m.g>
        </svg>
        <figcaption className="mk-legend">
          {loaded.state === "failed" ? "No se han podido cargar sus tiros."
            : <><span><i style={{ background: "#fff", border: "1px solid #6b7770" }} />Dentro</span><span><i style={{ background: "#3b1c10" }} />Fuera</span></>}
        </figcaption>
      </figure>
      <div className="mk-reading mk-court-side">
        <h2>{player.name}</h2>
        {player.team && <p className="mk-note">{player.team}</p>}
        <p className="mk-figure"><span><Flaps text={String(player.points)} motion={motion} /></span>puntos en tiros de campo, sin tiros libres</p>
        <dl className="mk-minis">
          {figures.map(([label, [made, all]]) => (
            <div key={label}><dt>{label}</dt><dd>{made}/{all}<small>{all ? share(made / all) : "sin tiros"}</small></dd></div>
          ))}
          <div><dt>Por tiro</dt><dd>{decimal(player.points / taken)}<small>media {decimal(average)}</small></dd></div>
        </dl>
        <div className="mk-metrics" role="group" aria-label="Jugador">
          {shooters.map((s, k) => <button key={s.id} type="button" aria-pressed={k === i} onClick={() => setI(k)}>{s.name}</button>)}
        </div>
      </div>
    </>
  );
}
