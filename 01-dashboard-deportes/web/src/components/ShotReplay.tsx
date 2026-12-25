"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ballArc, shooterCamera, type Camera } from "@/lib/shot-camera";
import {
  blockPoint,
  CROSSBAR,
  distanceMetres,
  GOAL_HALF_WIDTH,
  shotPath,
  shotStart,
  type Point3,
  type Trajectory,
} from "@/lib/shot-geometry";
import type { FootballShot } from "@/lib/football-events";
import { pe } from "@/lib/players-es";
import { shotOutcome, type MappedShot } from "./FootballShotMap";
import { shotXg, xgPercent, xgSourceLabel, type FootballXgSource } from "@/lib/football-xg";

// Repetición del tiro con la cámara detrás del tirador, como en una retransmisión.
const W = 960;
const H = 540;
const DURATION = 900;
const CHALK = "#f4f7f0";
const SITUATIONS: Record<string, string> = {
  regular: "Jugada",
  corner: "Córner",
  "set-piece": "Balón parado",
  "fast-break": "Contraataque",
  penalty: "Penalti",
  "free-kick": "Falta directa",
  assisted: "Jugada con asistencia",
};
const OTHER_SITUATION = "Otra situación";
const TRAJECTORIES: Record<Trajectory, string> = {
  raso: "Raso",
  "media-altura": "A media altura",
  arriba: "Arriba",
  "sobre-larguero": "Por encima del larguero",
  "fuera-lado": "Fuera por un lado",
  parado: "Parado antes de la línea",
};
const LEFT_POST = 34 - GOAL_HALF_WIDTH;
const RIGHT_POST = 34 + GOAL_HALF_WIDTH;
const NET_DEPTH = 2;
const NET_TOP = 1.4;
const STAND_D = -7;
const MAX_ZOOM = 2.6;
const metres = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const easeOutCubic = (k: number) => 1 - (1 - k) ** 3;
const prefersReducedMotion = () =>
  typeof globalThis.matchMedia === "function" &&
  globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
const canAnimate = () =>
  typeof globalThis.requestAnimationFrame === "function" &&
  !prefersReducedMotion();

const p3 = (x: number, d: number, z: number): Point3 => ({ x, d, z });
const lerp = (a: Point3, b: Point3, k: number) =>
  p3(a.x + (b.x - a.x) * k, a.d + (b.d - a.d) * k, a.z + (b.z - a.z) * k);
const xy = (q: [number, number]) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;

// Lo visible para la cámara es un semiespacio (delante del plano cercano), así que
// el borde de un segmento que sale de él se encuentra por bisección sobre project().
function edge(cam: Camera, inside: Point3, outside: Point3) {
  let a = inside,
    b = outside;
  for (let i = 0; i < 18; i++) {
    const m = lerp(a, b, 0.5);
    if (cam.project(m)) a = m;
    else b = m;
  }
  return a;
}

// Recorte de Sutherland-Hodgman contra ese semiespacio; null si no queda nada.
function polygon(cam: Camera, pts: Point3[]) {
  const out: Point3[] = [];
  pts.forEach((cur, i) => {
    const prev = pts[(i + pts.length - 1) % pts.length];
    const inCur = cam.project(cur) !== null,
      inPrev = cam.project(prev) !== null;
    if (inCur !== inPrev) out.push(inCur ? edge(cam, cur, prev) : edge(cam, prev, cur));
    if (inCur) out.push(cur);
  });
  if (out.length < 3) return null;
  return `M${out.map((p) => xy(cam.project(p)!)).join("L")}Z`;
}

// Polilínea recortada tramo a tramo; los puntos sin proyección se omiten.
function polyline(cam: Camera, pts: Point3[]) {
  let d = "",
    last = "";
  for (let i = 1; i < pts.length; i++) {
    let a = pts[i - 1],
      b = pts[i];
    const inA = cam.project(a) !== null,
      inB = cam.project(b) !== null;
    if (!inA && !inB) continue;
    if (!inA) a = edge(cam, b, a);
    if (!inB) b = edge(cam, a, b);
    const from = xy(cam.project(a)!);
    // Tramos contiguos se unen en un solo trazo para que las esquinas queden limpias.
    d += `${from === last ? "" : `M${from}`}L${(last = xy(cam.project(b)!))}`;
  }
  return d;
}

const box = (x0: number, x1: number, depth: number) => [
  p3(x0, 0, 0),
  p3(x0, depth, 0),
  p3(x1, depth, 0),
  p3(x1, 0, 0),
];

// Tamaño en pantalla de una longitud real colocada en p (vertical).
function screenSize(cam: Camera, p: Point3, size: number) {
  const a = cam.project(p),
    b = cam.project({ ...p, z: p.z + size });
  return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
}

// Encuadre de realización: zoom sobre el tirador, el vuelo del balón y la portería,
// sin salir nunca del plano de 960 × 540 ya dibujado.
function framing(cam: Camera, start: Point3, end: Point3) {
  const pts = [
    start,
    end,
    ballArc(start, end, 0.5),
    p3(LEFT_POST, 0, CROSSBAR),
    p3(RIGHT_POST, 0, 0),
  ].flatMap((p) => {
    const q = cam.project(p);
    return q ? [q] : [];
  });
  if (pts.length === 0) return "";
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.min(MAX_ZOOM, Math.max(1, Math.min(W / (x1 - x0 + 240), H / (y1 - y0 + 200))));
  const clamp = (v: number, half: number, size: number) => Math.min(size - half, Math.max(half, v));
  const cx = clamp((x0 + x1) / 2, W / (2 * s), W),
    cy = clamp((y0 + y1) / 2 - 10, H / (2 * s), H);
  return `translate(${(W / 2 - s * cx).toFixed(1)} ${(H / 2 - s * cy).toFixed(1)}) scale(${s.toFixed(3)})`;
}

function buildScene(cam: Camera, start: Point3, end: Point3) {
  // El horizonte: un punto muy lejano en la dirección del tiro.
  const far = cam.project(lerp(start, p3(34, 0, 0), 200));
  const horizon = Math.min(H, Math.max(0, far ? far[1] : H * 0.35));
  // Grada detrás de la portería: dos tramos verticales a 7 m de la línea de gol.
  const wall = (z0: number, z1: number) =>
    polygon(cam, [p3(-60, STAND_D, z0), p3(128, STAND_D, z0), p3(128, STAND_D, z1), p3(-60, STAND_D, z1)]);
  const stands = [wall(0, 3), wall(3.6, 40)].filter((d): d is string => d !== null);
  const standBack = wall(0, 40);
  const stripes: string[] = [];
  for (let d = STAND_D; d < 70; d += 10) {
    const s = polygon(cam, [p3(-20, d, 0), p3(88, d, 0), p3(88, d + 5, 0), p3(-20, d + 5, 0)]);
    if (s) stripes.push(s);
  }
  const arcHalf = Math.acos(5.5 / 9.15);
  const arc = Array.from({ length: 17 }, (_, i) => {
    const phi = -arcHalf + (2 * arcHalf * i) / 16;
    return p3(34 + 9.15 * Math.sin(phi), 11 + 9.15 * Math.cos(phi), 0);
  });
  const spot = Array.from({ length: 12 }, (_, i) =>
    p3(34 + 0.2 * Math.cos((i * Math.PI) / 6), 11 + 0.2 * Math.sin((i * Math.PI) / 6), 0),
  );
  const lines = [
    polyline(cam, [p3(0, 70, 0), p3(0, 0, 0), p3(68, 0, 0), p3(68, 70, 0)]),
    polyline(cam, box(34 - 20.16, 34 + 20.16, 16.5)),
    polyline(cam, box(34 - 9.16, 34 + 9.16, 5.5)),
    polyline(cam, arc),
  ].join("");
  // Red: techo inclinado del larguero al fondo, fondo y laterales.
  const top = (k: number) => CROSSBAR + (NET_TOP - CROSSBAR) * k;
  const net: string[] = [];
  for (let i = 0; i <= 14; i++) {
    const x = LEFT_POST + (i * 2 * GOAL_HALF_WIDTH) / 14;
    net.push(polyline(cam, [p3(x, 0, CROSSBAR), p3(x, -NET_DEPTH, NET_TOP), p3(x, -NET_DEPTH, 0)]));
  }
  for (let j = 0; j <= 5; j++) {
    const z = (j * NET_TOP) / 5;
    net.push(polyline(cam, [p3(LEFT_POST, 0, z), p3(LEFT_POST, -NET_DEPTH, z), p3(RIGHT_POST, -NET_DEPTH, z), p3(RIGHT_POST, 0, z)]));
  }
  for (let k = 0; k <= 5; k++) {
    const d = (-k * NET_DEPTH) / 5;
    net.push(polyline(cam, [p3(LEFT_POST, d, 0), p3(LEFT_POST, d, top(k / 5)), p3(RIGHT_POST, d, top(k / 5)), p3(RIGHT_POST, d, 0)]));
  }
  const netBack = polygon(cam, [
    p3(LEFT_POST, -NET_DEPTH, 0),
    p3(LEFT_POST, -NET_DEPTH, NET_TOP),
    p3(RIGHT_POST, -NET_DEPTH, NET_TOP),
    p3(RIGHT_POST, -NET_DEPTH, 0),
  ]);
  const frame = polyline(cam, [
    p3(LEFT_POST, 0, 0),
    p3(LEFT_POST, 0, CROSSBAR),
    p3(RIGHT_POST, 0, CROSSBAR),
    p3(RIGHT_POST, 0, 0),
  ]);
  const frameWidth = Math.max(2.5, screenSize(cam, p3(34, 0, 1.2), 0.12));
  return { view: framing(cam, start, end), horizon, standBack, stands, stripes, lines, spot: polygon(cam, spot), net: net.join(""), netBack, frame, frameWidth };
}

// Silueta de portero o defensor de 1,8 m en el punto donde se cortó el tiro.
function Figure({ cam, at, keeper }: { cam: Camera; at: Point3; keeper: boolean }) {
  const foot = cam.project({ ...at, z: 0 }),
    head = cam.project({ ...at, z: 1.8 });
  if (!foot || !head) return null;
  const h = foot[1] - head[1];
  if (h <= 0) return null;
  const w = h * 0.26;
  const fill = keeper ? "#e9c46a" : "#d9dde3";
  return (
    <g fill={fill}>
      <circle cx={head[0]} cy={head[1] + h * 0.09} r={h * 0.09} />
      <rect x={foot[0] - w / 2} y={head[1] + h * 0.2} width={w} height={h * 0.8} rx={w / 2} />
    </g>
  );
}

/** A shot off the post is described by its result, not by its geometry. */
const trajectoryOf = (shot: FootballShot) => {
  const { trajectory } = shotPath(shot);
  return shot.outcome === "post" ? "Al palo" : trajectory ? TRAJECTORIES[trajectory] : pe.missing;
};

/** What is known about one shot, ready to be listed. */
export function shotDetails(shot: FootballShot, xgSource: FootballXgSource, rival: string | null, venue: "Casa" | "Fuera" | null) {
  const trajectoryText = trajectoryOf(shot);
  const sit = shot.situation ? (SITUATIONS[shot.situation] ?? OTHER_SITUATION) : pe.missing;
  const body = shot.body ? (pe.bodyParts[shot.body] ?? shot.body) : pe.missing;
  const rows: [string, string][] = [
    ["Resultado", shotOutcome(shot)],
    ["Minuto", `${shot.minute}′`],
    ...(rival
      ? [["Rival", venue ? `${rival}, ${venue === "Casa" ? "en casa" : "fuera"}` : rival] as [string, string]]
      : []),
    ["Situación", sit],
    ["Parte del cuerpo", body],
    ["Distancia", `${metres.format(distanceMetres(shotStart(shot)))} m`],
    [xgSourceLabel(xgSource), xgPercent(shotXg(shot, xgSource))],
    ["Trayectoria", trajectoryText],
  ];
  return { rows, trajectoryText };
}

/** The shot seen from behind the shooter. It flies once; a new `key` plays it again. */
export function ShotView({ shot }: { shot: FootballShot }) {
  const { start, end, cam, scene } = useMemo(() => {
    const path = shotPath(shot);
    const cam = shooterCamera(path.start, W, H);
    return { ...path, end: path.end ?? path.start, cam, scene: buildScene(cam, path.start, path.end ?? path.start) };
  }, [shot]);
  const [animated] = useState(canAnimate);
  const [t, setT] = useState(() => (animated ? 0 : 1));
  useEffect(() => {
    if (!animated) return;
    let id = 0;
    let t0: number | null = null;
    const step = (now: number) => {
      t0 ??= now;
      const k = Math.min(1, (now - t0) / DURATION);
      setT(easeOutCubic(k));
      if (k < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [animated]);

  const samples = 48;
  const trail: Point3[] = [];
  for (let i = 0; i <= samples && i / samples < t; i++) trail.push(ballArc(start, end, i / samples));
  const ball = ballArc(start, end, t);
  trail.push(ball);
  const ballXY = cam.project(ball);
  const shadowXY = cam.project({ ...ball, z: 0 });
  const r = Math.min(14, Math.max(3.5, screenSize(cam, ball, 0.22) / 2));
  // Misma codificación que el mapa: gol dorado, a puerta blanco, fuera o
  // bloqueado blanco discontinuo y algo transparente.
  const goal = shot.ownGoal || shot.outcome === "goal";
  const onTarget = !goal && (shot.outcome === "save" || shot.outcome === "post");
  const off = !goal && !onTarget;
  const colour = goal ? "#ffd35a" : "#ffffff";
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Vista del tiro desde la posición del jugador: ${trajectoryOf(shot).toLowerCase()}`}
      className="block h-auto w-full rounded-control"
    >
      <rect width={W} height={H} fill="#17191c" />
      <g transform={scene.view || undefined}>
      <rect y={scene.horizon} width={W} height={H - scene.horizon} fill="#2f7439" />
      {scene.stripes.map((d) => (
        <path key={d} d={d} fill="#347c40" />
      ))}
      {scene.standBack && <path d={scene.standBack} fill="#17191c" />}
      {scene.stands.map((d) => (
        <path key={d} d={d} fill="#202328" />
      ))}
      <path d={scene.lines} stroke={CHALK} strokeWidth="2" vectorEffect="non-scaling-stroke" fill="none" strokeLinejoin="round" />
      {scene.spot && <path d={scene.spot} fill={CHALK} />}
      {scene.netBack && <path d={scene.netBack} fill="#ffffff" fillOpacity=".06" />}
      <path d={scene.net} stroke="#ffffff" strokeOpacity=".35" strokeWidth="1" vectorEffect="non-scaling-stroke" fill="none" />
      <path
        d={scene.frame}
        stroke="#ffffff"
        strokeWidth={scene.frameWidth}
        fill="none"
        strokeLinejoin="round"
      />
      {shot.block && <Figure cam={cam} at={blockPoint(shot.block)} keeper={shot.outcome === "save"} />}
      {shadowXY && (
        <ellipse cx={shadowXY[0]} cy={shadowXY[1]} rx={r} ry={r * 0.35} fill="#000000" fillOpacity=".3" />
      )}
      <path
        d={polyline(cam, trail)}
        data-trail={off ? "off" : "on"}
        stroke={colour}
        strokeOpacity={off ? 0.75 : undefined}
        strokeDasharray={off ? "8 6" : undefined}
        strokeWidth="3"
        vectorEffect="non-scaling-stroke"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {ballXY && (
        <circle data-ball="" cx={ballXY[0]} cy={ballXY[1]} r={r} fill="#ffffff" stroke="#111214" strokeWidth="1" />
      )}
      </g>
    </svg>
  );
}

export function ShotReplay({
  shot,
  rival,
  venue,
  onClose,
  focusTitle = true,
  xgSource = "provider",
  onRecreate,
}: {
  shot: MappedShot;
  /** Opens the shot played by figures. */
  onRecreate?: () => void;
  rival: string | null;
  venue: "Casa" | "Fuera" | null;
  onClose: () => void;
  // Falso cuando se elige desde el selector: el foco se queda en él para seguir navegando.
  focusTitle?: boolean;
  xgSource?: FootballXgSource;
}) {
  // Con movimiento reducido el tiro se dibuja ya terminado y no hay nada que repetir.
  const [animated] = useState(canAnimate);
  const [run, setRun] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusTitle) title.current?.focus();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- solo al abrir

  const { rows } = shotDetails(shot, xgSource, rival, venue);
  const titleId = `replay-${shot.matchId}-${shot.key}`;
  return (
    <section
      aria-labelledby={titleId}
      className="rounded-control border border-border bg-bg p-3 sm:p-4"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h4 id={titleId} ref={title} tabIndex={-1} className="display scroll-mt-52 text-lg font-bold">
            {shotOutcome(shot)}, minuto {shot.minute}
          </h4>
          <p className="text-sm text-muted">Repetición desde detrás de {shot.playerName}</p>
        </div>
        <button
          type="button"
          aria-label="Cerrar repetición"
          className="min-h-11 min-w-11 shrink-0 rounded-control border border-border-strong px-3 text-sm font-semibold"
          onClick={onClose}
        >
          Cerrar
        </button>
      </div>
      <ShotView key={run} shot={shot} />
      <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {animated && (
        <button
          type="button"
          className="mt-3 min-h-11 rounded-control bg-fg px-4 text-sm font-semibold text-bg"
          onClick={() => setRun((n) => n + 1)}
        >
          Repetir tiro
        </button>
      )}
      {onRecreate && (
        <button type="button" className="ml-2 mt-3 min-h-11 rounded-control border border-border-strong px-4 text-sm font-semibold" onClick={onRecreate}>
          Recrear el remate
        </button>
      )}
    </section>
  );
}
