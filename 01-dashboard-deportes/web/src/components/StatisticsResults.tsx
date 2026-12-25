import Link from "@/components/Link";
import { useState } from "react";
import type {
  RankingResult,
  RankingRow,
  StatisticsState,
} from "@/lib/statistics";
import { statisticsQuery, isStatisticsPercentage } from "@/lib/statistics";
import { vars } from "@/lib/css-vars";
import { shirtName } from "@/lib/es-format";
import { fmt } from "@/lib/players-es";
import { clubColor, clubStripeVars } from "@/lib/club-colors";
import { FootballTeamLogo } from "./TeamCrest";
import { FigureCell, MovingRow, SortHead, WhoCell } from "./table-cells";
import { columnMax } from "@/lib/column-max";

/** Team rows use their own name; player rows the first club of their label. */
function rowColor(r: RankingRow, state: StatisticsState): string | null {
  return state.view === "teams"
    ? clubColor("football", { id: r.localId, name: r.name })
    : clubColor("football", { name: r.teamLabel.split(", ")[0] });
}

export function StatisticsResults({
  result,
  state,
  base,
  label,
  localOf,
}: {
  result: RankingResult;
  state: StatisticsState;
  base: string;
  label: string;
  /** The team page id of a provider team, for its crest. */
  localOf: (teamId?: number) => number | null;
}) {
  const [limit, setLimit] = useState(50);
  const [chosen,choose]=useState<number>();
  const first=result.rows[0];
  const top=result.rows.slice(0,10);
  const selected=top.find(r=>r.id===chosen)??first;
  const back = `${base}/estadisticas?${statisticsQuery(state)}`;
  const href = (r: RankingRow) =>
    state.view === "players"
      ? `${base}/jugador/${r.id}?from=${encodeURIComponent(back)}`
      : r.localId !== null
        ? `${base}/equipo/${r.localId}?from=${encodeURIComponent(back)}`
        : `${base}/jugadores?team=${r.id}&min=0`;
  const value = (r: RankingRow) =>
    `${fmt(r.value, state.mode === "total" && !["xg", "xa", "xga"].includes(state.metric) && !isStatisticsPercentage(state.view,state.metric) ? 0 : 2)}${isStatisticsPercentage(state.view,state.metric) ? "%" : ""}`;
  const max = Math.max(
    Number.EPSILON,
    ...top.map((r) => Math.abs(r.value)),
  );
  const longest = columnMax(result.rows.map((r) => Math.abs(r.value))), mostMinutes = columnMax(result.rows.map((r) => r.minutes));
  // A league mean only makes sense when the whole league is listed.
  const average = state.view === "teams" && !state.q && !state.team && result.rows.length > 1 && result.rows.every((r) => r.value >= 0)
    ? result.rows.reduce((sum, r) => sum + r.value, 0) / result.rows.length
    : null;
  return (
    <>
      <div className="studio-grid stats-grid">
      <figure
        aria-label="Primeros diez del ranking"
        className="ranking-chart mb-6 p-4 sm:p-6"
      >
        <figcaption className="mb-5 flex flex-wrap justify-between gap-2">
          <strong className="display text-xl">Los diez primeros</strong><small>Pulsa una torre para comparar</small>
          <span className="text-xs text-muted">
            {label}, de{" "}
            {state.order === "asc" ? "menor a mayor" : "mayor a menor"}
          </span>
        </figcaption>
        <div className="towers">
          <ol>
            {top.map((r) => (
              <li data-selected={selected?.id === r.id} key={r.id} style={{ ...clubStripeVars(rowColor(r, state)), ...vars({ "--v": Math.abs(r.value) / max }) }}>
                <button id={"compare-" + r.id} type="button" className="rank-peek" aria-label={`${value(r)}. Comparar ${r.name}`} aria-pressed={selected?.id === r.id} onClick={() => { choose(r.id); if (window.innerWidth < 1100) document.getElementById("rank-summary")?.focus(); }}>
                  <i><b>{value(r)}</b><FootballTeamLogo id={r.localId ?? localOf(r.teamIds.at(-1))} name={r.teamLabel} size={38} /></i>
                </button>
                <Link href={href(r)} className="entity-link" title={r.name}><span className="num">{r.rank}</span> {state.view === "players" ? shirtName(r.name) : r.name}</Link>
              </li>
            ))}
          </ol>
          {average !== null && average <= max && <span className="towers-mean" style={vars({ "--v": average / max })} />}
        </div>
        {average !== null && average <= max && <p className="mt-4 text-xs text-muted">La línea marca la media de la liga: {fmt(average, 2)}{isStatisticsPercentage(state.view, state.metric) ? " %" : ""}.</p>}
        {result.rows.some((r) => r.value < 0) && (
          <p className="mt-4 text-xs text-muted">
            La longitud representa magnitud absoluta; el signo se indica en el
            valor.
          </p>
        )}
      </figure>
      {selected && first && <section className="studio-card" id="rank-summary" aria-live="polite" tabIndex={-1}>
        <p className="text-sm">Puesto {selected.rank} · {selected.teamLabel}</p>
        <h2 className="display text-2xl">{selected.name}</h2>
        <div className="studio-numbers"><div>Valor<strong className="score">{value(selected)}</strong></div><div>Partidos<strong className="score">{selected.covered}</strong></div></div>
        <h3 className="font-semibold">{selected.id===first.id?"Comparación con el siguiente":"Frente al primero"}</h3>
        {[selected,selected.id===first.id?result.rows[1]:first].map(r=>r && <div className="mt-4" key={r.id}>
          <div className="flex justify-between gap-2"><span>{r.name}</span><b>{value(r)}</b></div>
          <div className="mt-2 h-2 rounded bg-surface-2"><div className="h-full rounded" style={{width:100*Math.abs(r.value)/max+"%",background:rowColor(r,state)??"var(--accent)"}}/></div>
        </div>)}
        <Link className="studio-action" href={href(selected)}>Ver ficha</Link>
        <button className="peek-return" onClick={()=>document.getElementById("compare-"+selected.id)?.focus()}>Volver al ranking</button>
      </section>}
      </div>
      <div className="tabla data-table-shell player-data-table border border-border bg-card">
        <div className="table-scroll" role="region" aria-label={`Ranking de ${label}`} tabIndex={0}>
        <table>
          <caption className="sr-only">Ranking de {label}</caption>
          <thead>
            <tr>
              <th scope="col">{state.view === "teams" ? "Equipo" : "Jugador"}</th>
              <SortHead label={label} sort={state.order === "asc" ? "ascending" : "descending"} />
              <SortHead label="Minutos cubiertos" />
              <SortHead label="Partidos cubiertos" />
            </tr>
          </thead>
          <tbody>
            {result.rows.slice(0, limit).map((r) => (
              <MovingRow key={r.id} club={clubStripeVars(rowColor(r, state))}>
                <WhoCell
                  rank={r.rank} name={r.name} href={href(r)}
                  badge={state.view === "teams" ? <FootballTeamLogo id={r.localId} name={r.name} size={34} /> : undefined}
                  note={state.view === "teams" && r.localId === null ? "Explorar plantilla, sin ficha vinculada" : r.teamLabel}
                />
                <FigureCell value={Math.abs(r.value)} max={longest} sorted>{value(r)}</FigureCell>
                <FigureCell value={r.minutes} max={mostMinutes}>{r.minutes === null ? "—" : fmt(r.minutes, 0)}</FigureCell>
                <td className="num tabla-figure">{r.covered} / {r.matches}</td>
              </MovingRow>
            ))}
          </tbody>
        </table>
        </div>
        {result.rows.length > limit && (
          <button
            type="button"
            className="m-4 min-h-11 rounded-control border border-border px-4 text-sm"
            onClick={() => setLimit((n) => n + 50)}
          >
            Mostrar 50 más ({result.rows.length - limit} restantes)
          </button>
        )}
      </div>
    </>
  );
}
