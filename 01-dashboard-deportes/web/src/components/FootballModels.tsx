"use client";

import { MATCH_TIME_ZONE } from "@/lib/matches";

import { clubColor } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { FootballTeamLogo } from "./TeamCrest";
import Link from "@/components/Link";
import { useState } from "react";
import { FootballEvidence, XgComparison } from "./FootballEvidence";
import { FootballForecastHistory } from "./FootballForecastHistory";
import type { FootballHistoryRow } from "@/lib/model-evidence";
import { FootballProjectionTable } from "./FootballProjectionTable";
import type { FootballModelReport } from "@/lib/football-models";
import type { SeasonOutlook } from "@/lib/season-outlook";
import { thousands } from "@/lib/es-format";
import { LeagueSimulation, type Relegation } from "./immersive/LeagueSimulation";
import { LEAGUES } from "@/lib/season-simulator";
import { WhatIf } from "./immersive/WhatIf";

const VIEWS = [
  ["simulation", "Simulación de liga"],
  ["fixtures", "Próximos partidos"],
  ["history", "Historial"],
  ["comparison", "Comparar xG"],
  ["evidence", "Cómo funcionan"],
] as const;
type View = (typeof VIEWS)[number][0];

const pct = (n: number) =>
  `${(n * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`;
const decimal = (n: number) =>
  n.toLocaleString("es-ES", { maximumFractionDigits: 2 });
export function FootballModels({
  report,
  segunda,
  base,
  history = [],
  focusTeam,
  outlook = null,
  relegation = null,
  initialView,
}: {
  /** View that opens, from the address. */
  initialView?: string;
  outlook?: SeasonOutlook | null;
  relegation?: Relegation;
  focusTeam?:number;
  history?: FootballHistoryRow[];
  report: FootballModelReport;
  segunda: boolean;
  base: string;
}) {
  const [view, setView] = useState<View>(VIEWS.find(([id]) => id === initialView)?.[0] ?? "simulation");
  const show = (next: View) => {
    setView(next);
    window.history.replaceState(window.history.state, "", next === "simulation" ? location.pathname : `${location.pathname}?ver=${next}`);
  };
  const [simulationView, setSimulationView] = useState<
    "table" | "probabilities"
  >(report.simulation ? "probabilities" : "table");
  const [showProvisional, setShowProvisional] = useState(true);
  const activeSimulation =
    report.simulation ??
    (showProvisional ? report.provisional_simulation : null);
  const isProvisional = !report.simulation && !!activeSimulation;
  const [team, setTeam] = useState("");
  const [metric, setMetric] = useState<
    | "champion"
    | "relegation"
    | "direct_promotion"
    | "promotion_playoff_place"
    | "top4"
  >("champion");
  const [picked,setPicked]=useState(focusTeam);
  const fixtures = report.fixtures.filter((f) =>
    `${f.home} ${f.away}`
      .toLocaleLowerCase("es")
      .includes(team.toLocaleLowerCase("es")),
  );
  const simulations = [...(activeSimulation?.teams ?? [])].sort(
    (a, b) => (b[metric] ?? 0) - (a[metric] ?? 0),
  );
  const focus = simulations.find(t=>t.local_id===picked && picked!=null) ?? simulations[0];
  const projectedFixtures = focus ? report.fixtures.filter(f=>f.home_team_id===focus.team_id||f.away_team_id===focus.team_id).slice(0,2) : [];
  const withChances = simulations.filter((t) => (t[metric] ?? 0) >= 0.0005);
  return (
    <div className="studio-lab min-w-0 space-y-6">
      <div
        role="group"
        aria-label="Secciones del laboratorio"
        data-own-tabs
        className="page-index"
      >
        {VIEWS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => show(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <details className="studio-info"><summary>Información del modelo · {new Date(report.created).toLocaleDateString("es-ES",{timeZone:MATCH_TIME_ZONE})} · Experimental</summary>
      <div className="rounded-panel border border-border bg-card p-5">
        <p className="font-semibold">Modelos experimentales · datos BSD</p>
        <p className="mt-2 text-sm text-muted">
          {report.coverage.matches.toLocaleString("es")} partidos y{" "}
          {report.coverage.shots.toLocaleString("es")} tiros en el conjunto de
          las seis competiciones. Las cifras de cada modelo y su prueba aparecen
          en «Cómo funcionan».
        </p>
        <p className="mt-1 text-xs text-muted">
          Informe: {new Date(report.created).toLocaleDateString("es-ES", { timeZone: MATCH_TIME_ZONE })} · Las
          probabilidades expresan incertidumbre, no resultados garantizados. Horas en Madrid.
        </p>
        {report.warnings.length > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-medium">
              Cobertura y limitaciones ({report.warnings.length})
            </summary>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-muted">
              {report.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </details>
        )}
      </div>
      </details>
      {view === "fixtures" && (
        <section className="space-y-4" aria-label="Predicciones de partidos">
          <label className="block text-sm font-semibold">
            Buscar equipo
            <input
              type="search"
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              className="mt-2 block h-11 w-full rounded-control border border-border bg-card px-3 text-fg"
              placeholder="Nombre del equipo"
            />
          </label>
          {fixtures.length ? (
            fixtures.slice(0, 60).map((f) => (
              <article
                key={f.match_id}
                className="rounded-panel border border-border bg-card p-5"
              >
                <p className="text-xs text-muted">
                  {new Date(f.date).toLocaleString("es-ES", {
                    timeZone: MATCH_TIME_ZONE,
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
                <h2 className="mt-2 text-lg font-bold">
                  {f.home_local_id ? (
                    <Link
                      className="underline decoration-border underline-offset-4 hover:text-accent"
                      href={`${base}/equipo/${f.home_local_id}`}
                    >
                      {f.home}
                    </Link>
                  ) : (
                    f.home
                  )}{" "}
                  <span className="font-normal text-muted">vs.</span>{" "}
                  {f.away_local_id ? (
                    <Link
                      className="underline decoration-border underline-offset-4 hover:text-accent"
                      href={`${base}/equipo/${f.away_local_id}`}
                    >
                      {f.away}
                    </Link>
                  ) : (
                    f.away
                  )}
                </h2>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  {(
                    [
                      ["home", f.home],
                      ["draw", "Empate"],
                      ["away", f.away],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <p className="truncate text-xs text-muted" title={label}>
                        {label}
                      </p>
                      <p className="num text-xl font-bold">
                        {pct(f.probabilities[key])}
                      </p>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="h-full bg-accent"
                          style={{
                            width: `${Math.min(1, Math.max(0, f.probabilities[key])) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-sm text-muted">
                  Media de goles del modelo: {decimal(f.home_rate)} –{" "}
                  {decimal(f.away_rate)}
                  {f.home_shots != null && f.away_shots != null
                    ? ` · Remates estimados: ${decimal(f.home_shots)} – ${decimal(f.away_shots)}`
                    : ""}
                </p>
                <Link
                  className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-accent underline underline-offset-4"
                  href={`${base}/partido/${f.match_id}`}
                >
                  Abrir centro de partido ↗
                </Link>
              </article>
            ))
          ) : (
            <p className="rounded-panel bg-card p-6 text-muted">
              No hay próximos partidos con predicción para esta selección.
            </p>
          )}
          {fixtures.length > 60 && (
            <p className="text-sm text-muted">
              Se muestran los primeros 60 partidos. Busca un equipo para acotar
              la lista.
            </p>
          )}
        </section>
      )}
      {view === "simulation" && outlook && (
        <div className="mk mk-lab-live" data-tone="lab">
          <section className="mk-panel" id="simulacion">
            <h2>La liga, jugada {thousands(LEAGUES)} veces</h2>
            <p className="mk-note">
              Tu navegador juega los {outlook.fixtures.length} partidos que quedan con los goles que el modelo espera de cada equipo. Cada casilla dice en qué porcentaje acaba ahí.
            </p>
            <LeagueSimulation outlook={outlook} relegation={relegation} />
          </section>
          <WhatIf outlook={outlook} relegation={relegation} />
        </div>
      )}
      {view === "simulation" && (
        <section className="min-w-0 rounded-panel border border-border bg-card p-5">
          {!report.simulation && report.provisional_simulation && (
            <div
              role="note"
              aria-label="Supuesto de la simulación provisional"
              className="mb-5 rounded-control border border-amber-400 bg-amber-50 p-4 text-amber-950"
            >
              <h3 className="font-bold">
                Simulación provisional · partido pendiente supuesto
              </h3>
              <p className="mt-2 text-sm">
                El proveedor marca{" "}
                {report.provisional_simulation.assumed_fixtures
                  .map((f) => `${f.home}–${f.away}`)
                  .join(", ")}{" "}
                como cancelado. Este escenario supone que se disputará como
                pendiente para completar los 38 partidos; no confirma una nueva
                fecha.
              </p>
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer font-semibold">
                  Supuestos del escenario
                </summary>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {report.provisional_simulation.assumptions.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </details>
              <button
                type="button"
                className="mt-3 min-h-11 rounded-control border border-amber-700 px-3 text-sm font-semibold"
                aria-pressed={showProvisional}
                onClick={() => setShowProvisional(!showProvisional)}
              >
                {showProvisional
                  ? "Ocultar escenario provisional"
                  : "Mostrar escenario provisional"}
              </button>
            </div>
          )}
          <h2 className="display text-2xl">
            {isProvisional
              ? "LaLiga · escenario provisional"
              : "La temporada, en probabilidades"}
          </h2>
          <p className="mt-2 text-sm text-muted">
            {activeSimulation
              ? `${activeSimulation.runs.toLocaleString("es")} simulaciones del calendario pendiente con el modelo de goles. `
              : ""}
            {segunda
              ? "Las plazas de playoff no equivalen a ascender: las eliminatorias no están simuladas."
              : "Las cuatro primeras plazas son una posición deportiva, no una garantía de clasificación europea."}
          </p>
          <label className="mt-4 block text-sm font-semibold">
            Objetivo
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value as typeof metric)}
              className="ml-3 h-11 max-w-full rounded-control border border-border bg-card px-3 text-fg"
            >
              <option value="champion">Ser campeón</option>
              {segunda ? (
                <>
                  <option value="direct_promotion">Ascenso directo</option>
                  <option value="promotion_playoff_place">
                    Plaza de playoff
                  </option>
                </>
              ) : (
                <option value="top4">Entre los cuatro primeros</option>
              )}
              <option value="relegation">Descenso</option>
            </select>
          </label>
          <div
            role="group"
            aria-label="Vista de la simulación"
            className="mt-5 flex flex-wrap gap-2"
          >
            {(
              [
                ["table", "Clasificación proyectada"],
                ["probabilities", "Probabilidades"],
              ] as const
            ).map(([id, label]) => (
              <button
                type="button"
                key={id}
                aria-pressed={simulationView === id}
                onClick={() => setSimulationView(id)}
                className={`min-h-11 rounded-control border border-border px-4 text-sm font-semibold ${simulationView === id ? "bg-accent text-white" : "bg-card text-fg"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="simulation-layout">
          {focus && <div className="studio-projection">
            <section><h3 className="display text-xl">{focus.name} · {decimal(focus.expected_points)} pts</h3>
              <div className="studio-numbers"><div>Título<strong>{pct(focus.champion)}</strong></div>
              <div>{segunda?"Ascenso directo":"Top 4"}<strong>{(segunda?focus.direct_promotion:focus.top4)!=null?pct((segunda?focus.direct_promotion:focus.top4)!):"—"}</strong></div>
              <div>Descenso<strong>{pct(focus.relegation)}</strong></div></div>
              <select aria-label="Equipo de la proyección" value={focus.local_id??""} onChange={e=>setPicked(Number(e.target.value))}>
                {simulations.filter(t=>t.local_id!=null).map(t=><option key={t.team_id} value={t.local_id}>{t.name}</option>)}
              </select>
            </section>
            <section><h3 className="display text-xl">Partidos proyectados</h3>
              {projectedFixtures.length===0 && <p>No quedan partidos proyectados para este equipo.</p>}
              {projectedFixtures.map(f=><div key={f.match_id} className="mt-3 text-xs">
                <b>{f.home} · {f.away}</b>
                <div className="studio-odds">{(["home","draw","away"] as const).map(k=><i key={k} style={{width:100*f.probabilities[k]+"%"}}/>)}</div>
                Local {pct(f.probabilities.home)} · X {pct(f.probabilities.draw)} · Visitante {pct(f.probabilities.away)}
              </div>)}
            </section>
          </div>}
          {simulationView === "table" && activeSimulation && (
            <FootballProjectionTable
              simulation={activeSimulation}
              base={base}
              objective={metric}
              slug={base.split("/")[1]}
              season={Number(base.split("/")[2])}
            />
          )}
          {simulationView === "probabilities" &&
            (simulations.length ? (
              <div className="chances">
                <ol>
                  {withChances.map((t) => (
                    <li key={t.team_id} style={vars({ "--v": t[metric]!, "--line": clubColor("football", { id: t.local_id, name: t.name }) ?? "#6b4bb0" })}>
                      <FootballTeamLogo id={t.local_id ?? null} name={t.name} size={34} />
                      {t.local_id ? <Link href={`${base}/equipo/${t.local_id}`}>{t.name}</Link> : <span>{t.name}</span>}
                      <button type="button" className="num" aria-label={`${t.name}: ${pct(t[metric]!)}`} disabled={t.local_id == null} aria-pressed={t.team_id === focus?.team_id} onClick={() => { setPicked(t.local_id); if (window.innerWidth < 1100) document.querySelector<HTMLElement>(".studio-projection select")?.focus(); }}>
                        <i /><b>{pct(t[metric]!)}</b>
                      </button>
                    </li>
                  ))}
                </ol>
                <p>Cada barra tiene 50 trozos: uno por cada 2 de cada 100 temporadas simuladas.</p>
                {withChances.length < simulations.length && <div>
                  <h3>En ninguna simulación, o casi</h3>
                  {simulations.filter((t) => !withChances.includes(t)).map((t) => (
                    <button key={t.team_id} type="button" title={t.name} aria-label={t.name} disabled={t.local_id == null} aria-pressed={t.team_id === focus?.team_id} onClick={() => setPicked(t.local_id)}><FootballTeamLogo id={t.local_id ?? null} name={t.name} size={32} /></button>
                  ))}
                </div>}
              </div>
            ) : (
              <p className="mt-5 text-muted">
                {report.simulation_unavailable_reason ??
                  "Todavía no hay una simulación publicada para esta temporada."}
              </p>
            ))}
          {simulationView === "table" && !activeSimulation && (
            <p className="mt-5 text-muted">
              {report.simulation_unavailable_reason ??
                "Todavía no hay una simulación publicada para esta temporada."}
            </p>
          )}
          </div>
          {activeSimulation?.simulated_at && (
            <p className="mt-4 text-xs text-muted">
              Simulación calculada el{" "}
              {new Date(activeSimulation.simulated_at).toLocaleString("es-ES", { timeZone: MATCH_TIME_ZONE })}.
            </p>
          )}
          {activeSimulation && (
            <p className="mt-5 text-xs text-muted">
              {activeSimulation.tie_break_warning}
            </p>
          )}
        </section>
      )}
      {view === "comparison" && <XgComparison model={report.shots} />}
      {view === "history" && (
        <FootballForecastHistory rows={history} base={base} />
      )}
      {view === "evidence" && (
        <section className="space-y-4" aria-label="Evaluación de modelos">
          <FootballEvidence
            title="Goles y resultado · Poisson"
            model={report.goals}
          />
          <FootballEvidence
            title="Remates de equipo · regresión"
            model={report.remates}
          />
          <FootballEvidence
            title="Calidad del tiro · xG"
            model={report.shots}
          />
        </section>
      )}
    </div>
  );
}
