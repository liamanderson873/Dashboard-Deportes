"use client";
import Link from "@/components/Link";
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { FootballShot } from "@/lib/football-events";
import { shotXg, xgPercent, xgSourceLabel, type FootballXgSource } from "@/lib/football-xg";
import xgModel from "@/lib/football-xg-model.json";
import { fmt } from "@/lib/players-es";
import { distanceMetres, goalCrossing, shotPath, type ShotPath } from "@/lib/shot-geometry";
import { FootballPitch } from "./FootballPitch";
import { has3d, ShotStage } from "./fichas/ShotStage";
import { Segmented } from "./immersive/kit";
import { RecreationDialog } from "./Recreation";
import { shotDetails, ShotReplay } from "./ShotReplay";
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
  /** Team the shot counts for. */
  club?: string;
  /** Name of its match under the row of shots; the rival when missing. */
  tape?: string;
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
const GOAL = "#ffd35a";
const OUTLINE = "#173d1f";
const input =
  "min-h-11 max-w-full rounded-control border border-border-strong bg-card px-3 text-sm";
const noWatch = () => () => {};
/** «90+3» comes after «90». */
const clock = (minute: number | string) => {
  const [main, added = 0] = String(minute).split("+").map(Number);
  return main + added / 100;
};
const keyOf = (s: MappedShot) => `${s.matchId}:${s.key}`;
const radius = (value: number | null) => 0.6 + 1.6 * Math.sqrt(value ?? 0.05);

function ShotMark({
  shot,
  path,
  kind,
  fill,
  selected,
  dimmed,
  onSelect,
  source,
}: {
  shot: MappedShot;
  path: ShotPath;
  kind: Kind;
  fill: string | null;
  selected: boolean;
  dimmed: boolean;
  onSelect: () => void;
  source: FootballXgSource;
}) {
  const { start, end } = path;
  const colour = kind === "goal" ? GOAL : "#ffffff";
  const width = (kind === "goal" ? 0.4 : 0.3) * (selected ? 2 : 1);
  const value = shotXg(shot, source);
  const r = radius(value);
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
      <title>{`${label}. ${xgSourceLabel(source)}: ${xgPercent(value)}`}</title>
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
          fill={kind === "goal" ? GOAL : "none"}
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
  title = "Dónde se generan las ocasiones",
  first = "field",
  children,
}: {
  shots: MappedShot[];
  coverage: string;
  title?: string;
  /** How the shots are seen to begin with. */
  first?: "field" | "goal";
  /** Goes over the filters. */
  children?: ReactNode;
  // Colores por equipo y selector de lado (partido).
  sides?: { home: Side; away: Side };
  onSideChange?: (side: "" | "home" | "away") => void;
}) {
  const [outcome, setOutcome] = useState(""),
    [source, setSource] = useState<FootballXgSource>("provider"),
    [selected, setSelected] = useState(""),
    [sideFilter, setSideFilter] = useState<"" | "home" | "away">(""),
    // El título de la repetición solo recibe el foco si se abrió desde el campo.
    [fromPitch, setFromPitch] = useState(false),
    [view, setView] = useState<"field" | "goal" | "flat">(first),
    [broken, setBroken] = useState(false),
    [recreated, setRecreated] = useState(false);
  // Sin WebGL queda el mapa plano, que es el mismo gráfico visto desde arriba.
  const can3d = useSyncExternalStore(noWatch, has3d, () => true) && !broken;
  const shown = can3d ? view : "flat";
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
    .sort((a, b) => (shotXg(b.s, source) ?? 0) - (shotXg(a.s, source) ?? 0));
  const active = visible.find((s) => keyOf(s) === selected) ?? null;
  const scored = visible.flatMap((s) => {
    const value = shotXg(s, source);
    return value === null ? [] : [value];
  });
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
  const inScene = can3d ? drawn.map(({ s, kind, path }) => ({
    key: keyOf(s), start: path.start, end: path.end, mouth: s.gm ? goalCrossing(s.gm) : null, kind,
    colour: sides ? sides[sideOf(s)].color : null, xg: shotXg(s, source),
    match: String(s.matchId), rival: s.tape ?? s.rival ?? s.matchLabel, below: sides !== undefined && sideOf(s) === "away",
    // The provider lists the latest match first.
    order: -shots.findIndex((x) => x.matchId === s.matchId) * 1000 + clock(s.minute),
    // The provider books an own goal to the team it favours; whoever struck it wears the other shirt.
    shot: s, team: (s.ownGoal ? s.rival : s.club) ?? null, against: (s.ownGoal ? s.club : s.rival) ?? null,
    title: `${s.playerName}, ${s.minute}′`, detail: `${shotOutcome(s)}, xG ${xgPercent(shotXg(s, source))}`,
  })) : [];
  const inPlay = active && dimKey && replayable ? {
    title: shotOutcome(active), subtitle: `${active.playerName}, minuto ${active.minute}`,
    rows: shotDetails(active, source, active.rival ?? null, active.venue ?? null).rows.slice(2),
    links: [
      ...(active.playerHref ? [{ href: active.playerHref, label: "Ver ficha" }] : []),
      ...(active.matchHref ? [{ href: active.matchHref, label: "Ver partido" }] : []),
    ],
  } : null;
  const goals = visible.filter((s) => kindOf(s) === "goal").length, onTarget = visible.filter((s) => matches("A puerta", s)).length;
  const total = scored.length ? scored.reduce((a, b) => a + b, 0) : null;
  const metres = (s: MappedShot) => distanceMetres(shotPath(s).start);
  const describe = (s: MappedShot) =>
    `${s.playerName}, ${s.matchLabel}, minuto ${s.minute}: ${shotOutcome(s)}, ${xgSourceLabel(source)}: ${xgPercent(shotXg(s, source))}, a ${fmt(metres(s), 1)} m`;
  return (
    <div
      ref={root}
      className="ficha-shots analysis-panel p-4 sm:p-5"
    >
      <div className="ficha-shots-head">
        <div>
          <h3 className="display">{title}</h3>
          <p className="mt-1 text-sm text-muted">
            {coverage}
            <span className="sr-only">{visible.length} tiros localizados</span>
          </p>
        </div>
        <dl>
          {([["Tiros", String(visible.length)], ["A puerta", String(onTarget)], ["Goles", String(goals)], ["xG", fmt(total, 1)]] as const).map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      </div>
      {children}
      <div className="ficha-shots-filters">
        {can3d && visible.length > 0 && <div className="ficha-shots-view mk"><Segmented label="Cómo ver los tiros" value={view} onChange={setView} options={[["field", "En el campo"], ["goal", "En la portería"], ["flat", "Plano"]]} /></div>}
        <label className="flex flex-col gap-1 text-sm">
          Fuente de calidad del tiro
          <select className={input} value={source} onChange={(e) => setSource(e.target.value as FootballXgSource)}>
            <option value="provider">xG del proveedor</option>
            <option value="model">Probabilidad de gol · nuestro modelo</option>
          </select>
        </label>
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
          {shown !== "flat" ? (
            <ShotStage shots={inScene} view={shown} picked={inPlay ? activeKey : ""} pick={inPlay} onFail={() => setBroken(true)} onRecreate={() => setRecreated(true)}
              onPick={(key) => { setFromPitch(false); setSelected(key); }} />
          ) : (
          /* En pantallas anchas la repetición va al lado del campo; en móvil, debajo. */
          <div className={active && replayable ? "grid items-start gap-4 lg:grid-cols-2" : ""}>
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
                    source={source}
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
                xgSource={source}
                rival={active.rival ?? null}
                venue={active.venue ?? null}
                onClose={closeReplay}
                focusTitle={fromPitch}
                onRecreate={() => setRecreated(true)}
              />
            ) : active && (
              <p className="mt-3 text-sm text-muted">Este tiro no tiene datos de trayectoria para verlo desde la posición del jugador.</p>
            )}
          </div>
          )}
          {active && replayable && (
            <RecreationDialog
              open={recreated} onClose={() => setRecreated(false)} shot={active}
              title={active.playerName} subtitle={`${shotOutcome(active)}, minuto ${active.minute}, ${active.matchLabel}`}
              // The provider books an own goal to the team it favours; whoever struck it wears the other shirt.
              team={{ name: active.ownGoal ? active.rival : active.club }} rival={{ name: active.ownGoal ? active.club : active.rival }}
              facts={shotDetails(active, source, null, null).rows.slice(2)}
            />
          )}
          <ul className="ficha-shots-legend">
            <li className="flex items-center gap-2">
              <svg aria-hidden="true" viewBox="0 0 26 8" className="h-2 w-6">
                <line x1="1" y1="4" x2="21" y2="4" stroke={GOAL} strokeWidth="1.6" />
                <circle cx="22" cy="4" r="2.5" fill={GOAL} />
              </svg>
              Gol
            </li>
            <li className="flex items-center gap-2">
              <svg aria-hidden="true" viewBox="0 0 26 8" className="h-2 w-6">
                <line x1="1" y1="4" x2="20" y2="4" stroke="#ffffff" strokeWidth="1.6" />
                <circle cx="22" cy="4" r="2.2" fill="none" stroke="#ffffff" strokeWidth="1" />
              </svg>
              Parado o al poste
            </li>
            <li className="flex items-center gap-2">
              <svg aria-hidden="true" viewBox="0 0 26 8" className="h-2 w-6">
                <line x1="1" y1="4" x2="25" y2="4" stroke="#ffffff" strokeOpacity=".75" strokeWidth="1.6" strokeDasharray="4 3" />
              </svg>
              Fuera o bloqueado
            </li>
            <li>{shown === "flat" ? "El tamaño del punto indica el xG del tiro" : "Los tiros desde el mismo sitio se separan un poco para verlos todos"}</li>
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
                  {shotXg(active, source) === null
                    ? "xG no disponible"
                    : source === "model"
                      ? "Probabilidad de gol estimada por nuestro modelo para un tiro de estas características; no garantiza el resultado."
                      : `xG: probabilidad de gol estimada para un tiro de estas características (${active.estimated === true ? "estimación del proveedor" : active.estimated === false ? "dato del proveedor" : "origen no indicado"}).`}
                  <span className="mt-1 block">xG proveedor: {xgPercent(active.xg)} · Nuestro modelo: {xgPercent(shotXg(active, "model"))}</span>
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
      <details className="mb-3 text-sm">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Qué mide el xG de este mapa</summary>
        <strong>{xgSourceLabel(source)}</strong>
        <p className="mt-1 font-semibold">xG acumulado: {fmt(total, 2)} · {scored.length}/{visible.length} tiros con valor. Suma de probabilidades de los tiros filtrados con dato disponible.</p>
        <p className="mt-1 text-muted">{source === "model"
          ? "Dificultad estimada por nuestra regresión logística: una probabilidad menor indica un tiro más difícil. Modelo experimental; usa distancia, ángulo, minuto, localía, parte del cuerpo y situación. Geometría aproximada a la portería más cercana; puede fallar en tiros desde campo propio."
          : "Valor facilitado por el proveedor; puede ser una estimación del proveedor. No es una predicción de nuestro modelo."}</p>
        <p className="mt-1 text-muted">El tamaño del punto representa la probabilidad de gol de la fuente elegida. Sin valor disponible se usa un tamaño fijo; no equivale a 0 %.</p>
        {source === "model" && <p className="mt-1 text-muted">{scored.length} de {visible.length} tiros con predicción. Autogoles y tipos no admitidos quedan sin estimación. No utiliza el resultado observado para calcular la probabilidad. Versión entrenada para {xgModel.season}–{String(xgModel.season + 1).slice(-2)}.</p>}
      </details>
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
                  xgSourceLabel(source),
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
                  <td className="num p-2">{xgPercent(shotXg(s, source))}</td>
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
