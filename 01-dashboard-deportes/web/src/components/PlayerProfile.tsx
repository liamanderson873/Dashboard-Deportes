"use client";

import Link from "next/link";
import type { FootballActivity } from "@/lib/football-events";
import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
const Activity = dynamic(() => import("./FootballPlayerActivity").then(m => m.FootballPlayerActivity), {
  loading: () => <p role="status">Cargando tiros y pases…</p>,
});

function DeferredActivity(props: ComponentProps<typeof Activity>) {
  const section = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = section.current;
    if (!node || visible || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) setVisible(true);
    }, { rootMargin: "450px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);
  return <div id="ficha-actividad" ref={section}>
    {visible ? <Activity {...props} /> :
      <button className="studio-action mb-6" onClick={() => setVisible(true)}>Ver tiros y pases</button>}
  </div>;
}
import { ProfileNav } from "./ProfileNav";
import { useMemo, useState } from "react";
import {
  aggregatePlayers,
  ageAt,
  metricKeys,
  metricValue,
  percentile,
  similarPlayers,
  type Aggregate,
  type Metric,
  type MetricMode,
  isPlayerPercentage,
  type PlayerData,
} from "@/lib/player-analytics";
import { playerMetrics } from "@/lib/statistics";
import { pe, fmt, positionLabel } from "@/lib/players-es";
import { nationalityLabel } from "@/lib/translate";
import { Field, button, control } from "./PlayerShared";
import { PlayerStar } from "./PlayerFollow";
import { Coverage } from "./TeamPlayerStats";
import { LineChart } from "./LineChart";

export function Comparison({
  one,
  two,
  per90,
  cohort,
  minimum,
  base,
}: {
  one: Aggregate;
  two: Aggregate;
  per90: boolean | MetricMode;
  cohort: Aggregate[];
  minimum: number;
  base?: string;
}) {
  const [group, setGroup] = useState("all");
  const groups: Record<string, Metric[]> = Object.fromEntries([...new Set(playerMetrics.map(m=>m.category))].map(category=>[category,playerMetrics.filter(m=>m.category===category).map(m=>m.key as Metric)]));
  const shown = groups[group] ?? metricKeys;
  return (
    <>
      <label className="mb-4 flex max-w-xs flex-col gap-2 text-sm">
        Métricas de la comparación
        <select
          className={control}
          value={group}
          onChange={(e) => setGroup(e.target.value)}
        >
          <option value="all">Todas las métricas</option>
          {Object.keys(groups).map(category=><option key={category} value={category}>{category}</option>)}
        </select>
      </label>
      <div className="overflow-x-auto rounded-panel border border-border bg-card">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{pe.tabs.comparar}</caption>
          <thead>
            <tr className="bg-surface-2">
              <th className="p-3">Estadística</th>
              <th className="p-3">{base?<Link className="entity-link" href={`${base}/jugador/${one.player.id}`}>{one.player.name}</Link>:one.player.name}</th>
              <th className="p-3">{base?<Link className="entity-link" href={`${base}/jugador/${two.player.id}`}>{two.player.name}</Link>:two.player.name}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th className="p-3">{pe.minutes}</th>
              <td className="num p-3">{fmt(one.minutes, 0)}</td>
              <td className="num p-3">{fmt(two.minutes, 0)}</td>
            </tr>
            {shown.map((k) => (
              <tr key={k} className="border-t border-border">
                <th scope="row" className="p-3">
                  {pe.metrics[k]}
                </th>
                {[one, two].map((r) => {
                  const pc = percentile(r, cohort, k, minimum);
                  return (
                    <td key={r.player.id} className="num p-3">
                      <strong>{fmt(metricValue(r, k, per90))}{isPlayerPercentage(k)?" %":""}</strong>
                      <span className="mt-1 block text-xs text-subtle">
                        {r.coveredMatches[k]}/{r.matches} {pe.observed}
                        {pc ? `, percentil ${fmt(pc.value, 0)} (n=${pc.size})` : ""}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-subtle">{pe.percentile}</p>
    </>
  );
}
export function PlayerProfile({
  data,
  id,
  base,
  today,
  activity = [],
}: {
  data: PlayerData;
  id: number;
  base: string;
  today: string;
  activity?: FootballActivity[];
}) {
  const [recentMetric,setRecentMetric] = useState<Metric>("shots");
  const [highlight,setHighlight] = useState<number>();
  const [period, setPeriod] = useState<"season" | "five">("season"),
    [mode, setMode] = useState<MetricMode>("total");
  const rows = useMemo(
    () => aggregatePlayers(data.players, data.appearances, period),
    [data, period],
  );
  const row = rows.find((r) => r.player.id === id);
  if (!row) return null;
  const log = data.appearances
    .filter((a) => a.playerId === id && a.minutes !== null && a.minutes > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  const similar = data.peers?.[period] ?? similarPlayers(row, rows, period === "five" ? 90 : 180);
  const points = [...log].reverse().reduce<{ x: number; y: number }[]>(
    (acc, r) => [
      ...acc,
      {
        x: acc.length + 1,
        y:
          (acc.at(-1)?.y ?? 0) +
          (r.metrics.goals ?? 0) +
          (r.metrics.assists ?? 0),
      },
    ],
    [],
  );
  const recent = log.slice(0,8).reverse();
  const values = recent.map(entry=>entry.metrics[recentMetric]).filter(v=>v!=null);
  const ceiling = Math.max(1,...values);
  const mean = values.length ? values.reduce((a,b)=>a+b,0)/values.length : null;
  const total = points.at(-1)?.y ?? 0;
  const allGcaKnown = log.every(
    (a) => a.metrics.goals != null && a.metrics.assists != null,
  );
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-muted">
          {positionLabel(row.player.position)},{" "}
          {fmt(ageAt(row.player.birth, today), 0)} años,{" "}
          {nationalityLabel(row.player.nationality) ?? pe.missing}
        </p>
        <PlayerStar id={id} />
      </div>
      <ProfileNav
        sections={[
          { label: "Estadísticas", href: "#ficha-estadisticas" },
          { label: "Tiros y pases", href: "#ficha-actividad" },
          ...(points.length > 1 && allGcaKnown
            ? [{ label: "Evolución", href: "#ficha-evolucion" }]
            : []),
          { label: "Jugadores similares", href: "#ficha-similares" },
          { label: "Últimos partidos", href: "#ficha-partidos" },
        ]}
        links={[
          ...row.teamIds.flatMap((teamId) => {
            const team = data.teams.find((team) => team.id === teamId);
            return team?.localId
              ? [{ label: team.name, href: `${base}/equipo/${team.localId}` }]
              : [];
          }),
          {
            label: "Comparar este jugador",
            href: `${base}/jugadores?tab=comparar&a=${id}`,
          },
          { label: "Todos los jugadores", href: `${base}/jugadores` },
        ]}
      />
      <Coverage data={data} />
      <div className="player-measures mb-5 flex flex-wrap gap-3">
        <Field label={pe.period}>
          <select
            className={control}
            value={period}
            onChange={(e) => setPeriod(e.target.value as "season" | "five")}
          >
            <option value="season">{pe.season}</option>
            <option value="five">{pe.five}</option>
          </select>
        </Field>
        <Field label={pe.mode}>
          <select
            className={control}
            value={mode}
            onChange={(e) => setMode(e.target.value as MetricMode)}
          >
            <option value="total">{pe.totals}</option>
            <option value="game">{pe.perGame}</option>
            <option value="90">{pe.per90}</option>
          </select>
        </Field>
        <Link
          className={`${button} self-end`}
          href={`${base}/jugadores?tab=comparar&a=${id}`}
        >
          {pe.tabs.comparar}
        </Link>
      </div>
      <p className="mb-5 text-sm text-muted">
        {fmt(row.minutes, 0)} minutos en {row.matches} partidos con{" "}
        {row.teamIds
          .map((id) => data.teams.find((t) => t.id === id)?.name)
          .join(" y ")}
      </p>
      <section id="ficha-estadisticas" className="mb-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(["goals", "assists", "shots", "passes"] as Metric[]).map((k) => (
            <div key={k} className="stat-card bg-card p-4 sm:p-5">
              <p className="eyebrow">{pe.metrics[k]}</p>
              <p className="score my-3 text-4xl">
                {fmt(metricValue(row, k, mode))}
              </p>
              <p className="text-xs text-subtle">
                {row.coveredMatches[k]}/{row.matches} {pe.observed}
              </p>
            </div>
          ))}
        </div>
        {recent.length>0 && <div className="studio-grid recent-grid">
          <div className="studio-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="display text-2xl">Forma reciente</h2>
              <select aria-label="Métrica de forma reciente" value={recentMetric} onChange={e=>setRecentMetric(e.target.value as Metric)}>
                {(["shots","goals","assists","passes","xg"] as const).map(k=><option key={k} value={k}>{pe.metrics[k]}</option>)}
              </select>
            </div>
            <p className="mt-2 text-sm text-muted">Por partido · últimas {recent.length} apariciones</p>
            <div className="studio-bars">
              {recent.map(entry=>{
                const v=entry.metrics[recentMetric];
                const day=entry.date.slice(5,10).split("-").reverse().join("/");
                return <button key={entry.matchId} aria-pressed={entry.matchId===(highlight??recent.at(-1)?.matchId)} onClick={()=>setHighlight(entry.matchId)}>
                  <b>{v==null?"—":fmt(v,2)}</b><i style={{height:80*(v??0)/ceiling+"%"}}/><small>{day}</small>
                </button>
              })}
              {mean!=null && <span style={{bottom:80*mean/ceiling+"%"}}/>}
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-sm"><Link className="entity-link" href={base+"/partido/"+(highlight??recent.at(-1)?.matchId)}>Ver partido seleccionado</Link>
              <span>┄ Media {mean==null?"—":fmt(mean,2)}</span></div>
          </div>
          <div className="studio-card"><h2 className="display text-2xl">Últimos rivales</h2>
            {log.slice(0,5).map(entry=>{
              const game=data.matches.find(g=>g.id===entry.matchId);
              return <Link key={entry.matchId} className="studio-match" href={base+"/partido/"+entry.matchId}>
                <span>{game?(game.homeId===entry.teamId?game.away:game.home):entry.date.slice(0,10)}</span>
                <small>{entry.minutes} min</small><b>{entry.metrics.goals??"—"} G</b>
              </Link>
            })}
          </div>
        </div>}
        {[...new Set(playerMetrics.map(m=>m.category))].map(category=>(
          <details className="mt-3 rounded-panel border border-border bg-card p-4" key={category}>
            <summary className="min-h-11 cursor-pointer font-semibold text-accent">{category}</summary>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {playerMetrics.filter(m=>m.category===category).map(m=>{
                const k=m.key as Metric;
                return <div key={k} className="stat-card bg-card p-4">
                  <p className="eyebrow">{pe.metrics[k]}</p>
                  <p className="score my-3 text-3xl">{fmt(metricValue(row,k,mode))}{isPlayerPercentage(k)?" %":""}</p>
                  <p className="text-xs text-subtle">{row.coveredMatches[k]}/{row.matches} {pe.observed}</p>
                </div>;
              })}
            </div>
          </details>
        ))}
      </section>
      <p className="mb-8 text-xs text-subtle">{pe.formula}</p>
      {points.length > 1 && allGcaKnown && (
        <section id="ficha-evolucion" className="mb-8">
          <h2 className="display mb-3 text-2xl font-bold">{pe.evolution}</h2>
          <LineChart series={[{ id: "player-contribution", label: "Goles y asistencias", highlight: true,
            points: points.map((point, index) => ({ x: index + 1, y: point.y })) }]}
            ariaLabel={`${pe.evolution}: ${total}`} xLabel="Partido" yLabel="Goles + asistencias" />
          <p className="mt-2 text-xs text-subtle">
            Acumulado de goles y asistencias de la temporada. Valores exactos en
            el registro inferior.
          </p>
        </section>
      )}
      <DeferredActivity
        activity={activity}
        name={row.player.name}
        base={base}
        team={
          data.teams.find(
            (t) => t.id === (log[0]?.teamId ?? row.player.teamIds[0]),
          ) ?? null
        }
      />
      <section id="ficha-similares" className="mb-8">
        <h2 className="display mb-3 text-2xl font-bold">{pe.similar}</h2>
        <p className="mb-3 text-sm text-muted">{pe.similarity}</p>
        {similar.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {similar.map((s) => (
              <li
                className="rounded-panel border border-border bg-card p-4"
                key={s.row.player.id}
              >
                <Link
                  className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline"
                  href={`${base}/jugador/${s.row.player.id}`}
                >
                  {s.row.player.name}
                </Link>
                <p className="num text-sm">
                  {fmt(s.score, 0)}/100 en{" "}
                  {s.metrics.map((k) => pe.metrics[k]).join(", ")}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-4 text-muted">{pe.noSimilar}</p>
        )}
      </section>
      <h2 id="ficha-partidos" className="display mb-3 text-2xl font-bold">
        {pe.recent}
      </h2>
      <div className="overflow-x-auto rounded-panel border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2">
            <tr>
              {[
                pe.match,
                pe.team,
                pe.minutes,
                pe.metrics.goals,
                pe.metrics.assists,
                pe.metrics.xg,
              ].map((h) => (
                <th className="p-3" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {log.map((r) => {
              const m = data.matches.find((m) => m.id === r.matchId);
              return (
                <tr className="border-t border-border" key={r.matchId}>
                  <th className="min-w-52 p-3" scope="row">
                    <Link
                      className="inline-flex min-h-11 items-center text-accent hover:underline"
                      href={`${base}/partido/${r.matchId}`}
                    >
                      {m ? `${m.home} – ${m.away}` : r.date.slice(0, 10)}
                    </Link>
                    <span className="block text-xs font-normal text-subtle">
                      {r.date.slice(0, 10)}
                    </span>
                  </th>
                  <td className="p-3">
                    {data.teams.find((t) => t.id === r.teamId)?.name}
                  </td>
                  <td className="num p-3">{fmt(r.minutes, 0)}</td>
                  {(["goals", "assists", "xg"] as Metric[]).map((k) => (
                    <td key={k} className="num p-3">
                      {fmt(r.metrics[k])}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        {!log.length && <p className="p-4">{pe.empty}</p>}
      </div>
    </>
  );
}
