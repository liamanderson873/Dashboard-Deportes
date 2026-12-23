import Link from "next/link";
import { useState } from "react";
import type {
  RankingResult,
  RankingRow,
  StatisticsState,
} from "@/lib/statistics";
import { statisticsQuery, isStatisticsPercentage } from "@/lib/statistics";
import { fmt } from "@/lib/players-es";
import { clubColor, clubStripeVars } from "@/lib/club-colors";

/** Right-aligned numeric columns and the column the ranking is ordered by. */
const NUMERIC = [1, 3, 4, 5];
const SORTED = 3;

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
}: {
  result: RankingResult;
  state: StatisticsState;
  base: string;
  label: string;
}) {
  const [limit, setLimit] = useState(50);
  const [chosen,choose]=useState<number>();
  const first=result.rows[0];
  const selected=result.rows.slice(0,10).find(r=>r.id===chosen)??first;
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
    ...result.rows.slice(0, 10).map((r) => Math.abs(r.value)),
  );
  return (
    <>
      <div className="studio-grid stats-grid">
      <figure
        aria-label="Primeros diez del ranking"
        className="ranking-chart mb-6 p-4 sm:p-6"
      >
        <figcaption className="mb-5 flex flex-wrap justify-between gap-2">
          <strong className="display text-xl">Los diez primeros</strong><small>Pulsa la cifra para comparar</small>
          <span className="text-xs text-muted">
            {label}, de{" "}
            {state.order === "asc" ? "menor a mayor" : "mayor a menor"}
          </span>
        </figcaption>
        <ol className="statistics-bars">
          {result.rows.slice(0, 10).map((r) => (
            <li data-selected={selected?.id===r.id} key={r.id} style={clubStripeVars(rowColor(r, state))}>
              <span className="ranking-position num" aria-label={`Puesto ${r.rank}`}>{r.rank}</span>
              <Link href={href(r)} className="entity-link">
                {r.name}<small className="block text-xs text-muted">{r.teamLabel}</small>
              </Link>
              <span className="statistics-bar-track" aria-hidden="true">
                <i style={{ ...clubStripeVars(rowColor(r, state)), width: `${(100 * Math.abs(r.value)) / max}%` }} />
              </span>
              <button id={"compare-"+r.id} aria-label={value(r)+". Comparar "+r.name} aria-pressed={selected?.id===r.id} className="num rank-peek" onClick={()=>{choose(r.id);if(window.innerWidth<1100)document.getElementById("rank-summary")?.focus()}}>{value(r)}</button>
            </li>
          ))}
        </ol>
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
      <details className="studio-info" open><summary>Podio de la selección</summary>
      <section
        aria-label="Líderes de la muestra"
        className="ranking-podium statistics-podium"
      >
        {result.rows.slice(0, 3).map((r, i) => (
          <div
            className={`ranking-card ${i === 0 ? "ranking-card-leader" : ""}`}
            style={clubStripeVars(rowColor(r, state))}
            key={r.id}
          >
            <p className="eyebrow">Puesto {r.rank}</p>
            <Link
              href={href(r)}
              className="entity-link display mt-4 block text-xl font-bold"
            >
              {r.name}
            </Link>
            <p className="mt-2 text-xs opacity-80">{r.teamLabel}</p>
            <div className="ranking-card-value">
              <strong className="score">{value(r)}</strong>
            </div>
            <p className="text-xs opacity-80">{label}</p>
          </div>
        ))}
      </section>
      </details>
      <div className="data-table-shell player-data-table border border-border bg-card">
        <div className="table-scroll" role="region" aria-label={`Ranking de ${label}`} tabIndex={0}>
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Ranking de {label}</caption>
          <thead>
            <tr>
              {[
                "Nombre",
                "Puesto",
                "Equipo / fuente",
                label,
                "Minutos cubiertos",
                "Partidos cubiertos",
              ].map((h, i) => (
                <th
                  scope="col"
                  key={i}
                  aria-sort={
                    i === SORTED
                      ? state.order === "asc"
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                  className={`px-4 py-3 ${NUMERIC.includes(i) ? "text-right" : ""}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.slice(0, limit).map((r) => (
              <tr key={r.id} style={clubStripeVars(rowColor(r, state))}>
                <th scope="row" className="min-w-40 px-4 py-3">
                  <Link href={href(r)} className="entity-link">
                    {r.name}
                  </Link>
                  {state.view === "teams" && r.localId === null && (
                    <span className="block text-xs text-subtle">
                      Explorar plantilla, sin ficha vinculada
                    </span>
                  )}
                </th>
                <td className="num px-4 text-right">{r.rank}</td>
                <td className="min-w-36 px-4 text-xs text-muted">
                  {r.teamLabel}
                </td>
                <td className="table-key-metric is-sorted num px-4 text-right">
                  {value(r)}
                </td>
                <td className="num px-4 text-right">
                  {r.minutes === null ? "—" : fmt(r.minutes, 0)}
                </td>
                <td className="num whitespace-nowrap px-4 text-right">
                  {r.covered} / {r.matches}
                </td>
              </tr>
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
