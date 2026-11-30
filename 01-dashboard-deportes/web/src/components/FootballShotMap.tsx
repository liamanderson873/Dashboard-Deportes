"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import type { FootballShot } from "@/lib/football-events";
import { fmt } from "@/lib/players-es";
import { distanceMetres, shotPath, type ShotPath } from "@/lib/shot-geometry";
import { FootballPitch } from "./FootballPitch";
import { ShotReplay } from "./ShotReplay";
const LABELS: Record<string, string> = {
  goal: "Gol",
  save: "Parado",
  miss: "Fuera",
  block: "Bloqueado",
  // El proveedor lo emite aparte (un defensa lo saca bajo palos): mismo tipo que "block".
  "blocked-off-line": "Bloqueado en la línea",
  post: "Al poste",
};
export const shotOutcome = (s: FootballShot) =>
  s.ownGoal ? "Autogol" : (LABELS[s.outcome] ?? "Sin clasificar");
export type MappedShot = FootballShot & {
  playerName: string;
  playerHref?: string;
  matchHref?: string;
  matchLabel: string;
  matchId: number;
  rival?: string | null;
  venue?: "Casa" | "Fuera" | null;
};
export type Side = { name: string; color: string | null };
type Kind = "goal" | "target" | "off";
// Gol (el autogol cuenta como gol del rival); a puerta sin gol (parado o poste);
// fuera o bloqueado. null: no se dibuja.
const kindOf = (s: FootballShot): Kind | null =>
  s.ownGoal
    ? "goal"
    : !(s.outcome in LABELS)
      ? null
      : s.outcome === "goal"
        ? "goal"
        : s.outcome === "save" || s.outcome === "post"
          ? "target"
          : "off";
// Lado al que cuenta el tiro. En los datos del proveedor `home` de un autogol ya es el
// equipo beneficiado y su posición ya mira a la portería atacada: no hay que reflejarlo.
export const sideOf = (s: FootballShot): "home" | "away" =>
  s.home ? "home" : "away";
const FILTERS = [
  { value: "", label: "Todos", kinds: ["goal", "target", "off"] },
  { value: "Gol", label: "Goles", kinds: ["goal"] },
  { value: "A puerta", label: "A puerta", kinds: ["goal", "target"] },
  { value: "Fuera", label: "Fuera o bloqueados", kinds: ["off"] },
] as const;
const matches = (value: string, s: FootballShot) => {
  const f = FILTERS.find((x) => x.value === value);
  if (!f || !f.value) return true;
  const k = kindOf(s);
  return k !== null && (f.kinds as readonly Kind[]).includes(k);
};
// Los tiros de más de 40 m quedan fuera de la media pista dibujada; siguen en la tabla.
const PITCH_DEPTH = 40;
const TARGET = "#ffd35a";
const OUTLINE = "#173d1f";
const input =
  "min-h-11 max-w-full rounded-control border border-border-strong bg-card px-3 text-sm";
const keyOf = (s: MappedShot) => `${s.matchId}:${s.key}`;
const radius = (s: FootballShot) => 0.6 + 1.6 * Math.sqrt(s.xg ?? 0.05);

function ShotMark({
  shot,
  path,
  kind,
  fill,
  selected,
  dimmed,
  onSelect,
}: {
  shot: MappedShot;
  path: ShotPath;
  kind: Kind;
  fill: string | null;
  selected: boolean;
  dimmed: boolean;
  onSelect: () => void;
}) {
  const { start, end } = path;
  const colour = kind === "target" ? TARGET : "#ffffff";
  const width = (kind === "goal" ? 0.4 : 0.3) * (selected ? 2 : 1);
  const r = radius(shot);
  const label = `Minuto ${shot.minute}: ${shotOutcome(shot)}`;
  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={label}
      data-shot-key={keyOf(shot)}
      opacity={dimmed ? 0.25 : undefined}
      className="pitch-shot"
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <title>{`${label}. xG ${fmt(shot.xg, 2)}`}</title>
      {end && (
        <line
          x1={start.x}
          y1={start.d}
          x2={end.x}
          y2={Math.max(end.d, 0.6)}
          stroke={colour}
          strokeOpacity={kind === "off" ? 0.75 : 1}
          strokeWidth={width}
          strokeLinecap="round"
          strokeDasharray={kind === "off" ? "1 .7" : undefined}
        />
      )}
      {end && kind !== "off" && (
        <circle
          cx={end.x}
          cy={Math.max(end.d, 0.6)}
          r=".5"
          fill={kind === "goal" ? "#ffffff" : "none"}
          stroke={colour}
          strokeWidth=".2"
        />
      )}
      <circle
        cx={start.x}
        cy={start.d}
        r={r}
        fill={fill ?? colour}
        fillOpacity={kind === "off" ? 0.7 : 1}
        stroke={fill ? "#ffffff" : OUTLINE}
        strokeWidth={fill ? ".2" : ".15"}
      />
      <circle
        className="shot-ring"
        cx={start.x}
        cy={start.d}
        r={r + 0.7}
        fill="none"
        stroke="#ffffff"
        strokeWidth=".3"
      />
      {/* Foco de teclado: halo oscuro y anillo discontinuo, distinto del anillo de selección. */}
      <g className="shot-focus" fill="none">
        <circle
          cx={start.x}
          cy={start.d}
          r={r + 1.4}
          stroke="#0b1a0f"
          strokeWidth=".9"
        />
        <circle
          cx={start.x}
          cy={start.d}
          r={r + 1.4}
          stroke="#ffffff"
          strokeWidth=".35"
          strokeDasharray=".8 .5"
        />
      </g>
      {/* Zona táctil invisible: radio 5 m ≈ 45 px de diámetro a 375 px; más pequeña con ratón (CSS). */}
      <circle
        className="shot-hit"
        cx={start.x}
        cy={start.d}
        r="5"
        fill="transparent"
      />
    </g>
  );
}

export function FootballShotMap({
  shots,
  coverage,
  sides,
  onSideChange,
}: {
  shots: MappedShot[];
  coverage: string;
  // Colores por equipo y selector de lado (partido).
  sides?: { home: Side; away: Side };
  onSideChange?: (side: "" | "home" | "away") => void;
}) {
  const [outcome, setOutcome] = useState(""),
    [selected, setSelected] = useState(""),
    [sideFilter, setSideFilter] = useState<"" | "home" | "away">(""),
    // El título de la repetición solo recibe el foco si se abrió desde el campo.
    [fromPitch, setFromPitch] = useState(false);
  // Un filtro sin tiros en la selección actual (p. ej. al cambiar de partido) vuelve a "Todos".
  const effectiveOutcome = shots.some(
    (s) => outcome && matches(outcome, s),
  )
    ? outcome
    : "";
  const visible = shots.filter(
    (s) =>
      matches(effectiveOutcome, s) &&
      (!sides || !sideFilter || sideOf(s) === sideFilter),
  );
  const drawn = visible
    .flatMap((s) => {
      const kind = kindOf(s),
        path = shotPath(s);
      return kind && path.start.d <= PITCH_DEPTH ? [{ s, kind, path }] : [];
    })
    // Los de más xG debajo, para que los puntos pequeños sigan siendo pulsables.
    .sort((a, b) => (b.s.xg ?? 0) - (a.s.xg ?? 0));
  const active = visible.find((s) => keyOf(s) === selected) ?? null;
  const activeKey = active ? selected : "";
  const replayable = active !== null && shotPath(active).end !== null;
  const root = useRef<HTMLDivElement>(null);
  // Al cerrar la repetición el foco vuelve al tiro del campo, o al selector si no está dibujado.
  const closeReplay = () => {
    const key = activeKey;
    setSelected("");
    const quoted =
      typeof CSS !== "undefined" && typeof CSS.escape === "function"
        ? `"${CSS.escape(key)}"`
        : JSON.stringify(key);
    const mark = root.current?.querySelector<SVGGElement>(
      `[data-shot-key=${quoted}]`,
    );
    (mark ?? root.current?.querySelector<HTMLSelectElement>("[data-shot-picker]"))?.focus();
  };
  // Solo se atenúa el resto si el tiro elegido está dibujado en el campo.
  const dimKey = drawn.some(({ s }) => keyOf(s) === activeKey) ? activeKey : "";
  const metres = (s: MappedShot) => distanceMetres(shotPath(s).start);
  const describe = (s: MappedShot) =>
    `${s.playerName}, ${s.matchLabel}, minuto ${s.minute}: ${shotOutcome(s)}, xG ${fmt(s.xg, 2)}, a ${fmt(metres(s), 1)} m`;
  return (
    <div
      ref={root}
      className="analysis-panel rounded-panel border border-border p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="display text-xl font-bold">
            Dónde se generan las ocasiones
          </h3>
          <p className="mt-1 text-sm text-muted">
            {coverage}
            <span className="mt-1 block font-semibold text-fg">
              {visible.length} tiros localizados
            </span>
          </p>
        </div>
        {sides && (
          <div role="group" aria-label="Equipo" className="flex flex-wrap gap-2">
            {(
              [
                ["", "Ambos", null],
                ["home", sides.home.name, sides.home.color],
                ["away", sides.away.name, sides.away.color],
              ] as const
            ).map(([value, label, color]) => (
              <button
                key={value}
                type="button"
                aria-pressed={sideFilter === value}
                onClick={() => {
                  setSideFilter(value);
                  // Un filtro que oculta el tiro elegido también lo deselecciona.
                  if (active && value && sideOf(active) !== value) setSelected("");
                  onSideChange?.(value);
                }}
                className="side-toggle inline-flex min-h-11 items-center gap-2 rounded-control border border-border-strong bg-card px-3 text-sm font-semibold"
              >
                {color && (
                  <i
                    aria-hidden="true"
                    className="h-3 w-3 shrink-0 rounded-full border border-white"
                    style={{ background: color }}
                  />
                )}
                {label}
              </button>
            ))}
          </div>
        )}
        <label className="flex flex-col gap-1 text-sm">
          Resultado del tiro
          <select
            className={input}
            value={effectiveOutcome}
            onChange={(e) => {
              setOutcome(e.target.value);
              if (active && !matches(e.target.value, active)) setSelected("");
            }}
          >
            {FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {visible.length > 0 ? (
        <>
          {/* En pantallas anchas la repetición va al lado del campo; en móvil, debajo. */}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <div
              className="mx-auto w-full max-w-3xl"
              onKeyDown={(e) => {
                if (e.key === "Escape") setSelected("");
              }}
            >
              <FootballPitch
                ariaLabel={`Mapa de ${drawn.length} tiros sobre media pista; detalles en el selector y la tabla`}
              >
                {drawn.map(({ s, kind, path }) => (
                  <ShotMark
                    key={keyOf(s)}
                    shot={s}
                    path={path}
                    kind={kind}
                    fill={sides ? sides[sideOf(s)].color : null}
                    selected={activeKey === keyOf(s)}
                    dimmed={dimKey !== "" && dimKey !== keyOf(s)}
                    onSelect={() => {
                      setFromPitch(true);
                      setSelected(activeKey === keyOf(s) ? "" : keyOf(s));
                    }}
                  />
                ))}
              </FootballPitch>
            </div>
            {active && replayable ? (
              <ShotReplay
                key={activeKey}
                shot={active}
                rival={active.rival ?? null}
                venue={active.venue ?? null}
                onClose={closeReplay}
                focusTitle={fromPitch}
              />
            ) : (
              <p className="hidden rounded-control border border-border p-4 text-sm text-muted lg:block">
                {active
                  ? "Este tiro no tiene datos de trayectoria para verlo desde la posición del jugador."
                  : "Pulsa un tiro del campo para verlo desde la posición del jugador."}
              </p>
            )}
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
            <li className="flex items-center gap-2">
              <svg aria-hidden="true" viewBox="0 0 26 8" className="h-2 w-6">
                <line x1="1" y1="4" x2="21" y2="4" stroke="#ffffff" strokeWidth="1.6" />
                <circle cx="22" cy="4" r="2.5" fill="#ffffff" />
              </svg>
              Gol
            </li>
            <li className="flex items-center gap-2">
              <svg aria-hidden="true" viewBox="0 0 26 8" className="h-2 w-6">
                <line x1="1" y1="4" x2="20" y2="4" stroke={TARGET} strokeWidth="1.6" />
                <circle cx="22" cy="4" r="2.2" fill="none" stroke={TARGET} strokeWidth="1" />
              </svg>
              Parado o al poste
            </li>
            <li className="flex items-center gap-2">
              <svg aria-hidden="true" viewBox="0 0 26 8" className="h-2 w-6">
                <line x1="1" y1="4" x2="25" y2="4" stroke="#ffffff" strokeOpacity=".75" strokeWidth="1.6" strokeDasharray="4 3" />
              </svg>
              Fuera o bloqueado
            </li>
            <li>El tamaño del punto indica el xG del tiro</li>
          </ul>
          <label className="mt-4 flex flex-col gap-1 text-sm">
            Explorar un tiro
            <select
              data-shot-picker=""
              className={input}
              value={activeKey}
              onChange={(e) => {
                setFromPitch(false);
                setSelected(e.target.value);
              }}
            >
              <option value="">Selecciona un punto o un tiro</option>
              {visible.map((s) => (
                <option key={keyOf(s)} value={keyOf(s)}>
                  {describe(s)}
                </option>
              ))}
            </select>
          </label>
          <p role="status" className="mt-3 min-h-12 text-sm">
            {active ? (
              <>
                {describe(active)}
                {active.playerHref && (
                  <Link
                    className="entity-link ml-3 inline-flex min-h-11 items-center"
                    href={active.playerHref}
                  >
                    Ver ficha de {active.playerName}
                  </Link>
                )}
                {active.matchHref && (
                  <Link
                    className="entity-link ml-3 inline-flex min-h-11 items-center"
                    href={active.matchHref}
                  >
                    Ver partido
                  </Link>
                )}
                <span className="mt-1 block text-subtle">
                  {active.xg === null
                    ? "xG no disponible"
                    : `xG: probabilidad de gol estimada para un tiro de estas características (${active.estimated === true ? "estimación del proveedor" : active.estimated === false ? "dato del proveedor" : "origen no indicado"}).`}
                </span>
              </>
            ) : (
              "Pulsa un punto o usa el selector para ver su detalle. Escape quita la selección."
            )}
          </p>
        </>
      ) : (
        <p role="status" className="py-8 text-sm text-muted">
          No hay tiros localizados para esta selección. Consulta la cobertura:
          un mapa vacío no confirma que no se tirase.
        </p>
      )}
      <p className="mt-3 text-xs text-subtle">
        Posiciones del proveedor pasadas a metros y orientadas hacia la
        portería atacada. No se dibujan los tiros sin clasificar ni los lejanos
        a más de 40 m, que sí figuran en la tabla. Se excluyen las tandas de
        penaltis. El mapa puede ser parcial y no sustituye al marcador ni al
        total de tiros.
      </p>
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">
          Ver tiros en tabla
        </summary>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Detalle de los tiros localizados
            </caption>
            <thead>
              <tr>
                {[
                  "Minuto",
                  "Jugador",
                  "Partido",
                  "Resultado",
                  "xG",
                  "Distancia (m)",
                ].map((h) => (
                  <th className="p-2" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((s) => (
                <tr key={keyOf(s)} className="border-t border-border">
                  <td className="p-2">{s.minute}′</td>
                  <td className="p-2">
                    {s.playerHref ? (
                      <Link className="entity-link" href={s.playerHref}>
                        {s.playerName}
                      </Link>
                    ) : (
                      s.playerName
                    )}
                  </td>
                  <td className="p-2">
                    {s.matchHref ? (
                      <Link className="entity-link" href={s.matchHref}>
                        {s.matchLabel}
                      </Link>
                    ) : (
                      s.matchLabel
                    )}
                  </td>
                  <td className="p-2">{shotOutcome(s)}</td>
                  <td className="num p-2">{fmt(s.xg, 2)}</td>
                  <td className="num p-2">{fmt(metres(s), 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
