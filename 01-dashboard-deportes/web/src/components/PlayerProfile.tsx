"use client";

import Link from "@/components/Link";
import { FigureCell, WhoCell } from "./table-cells";
import { columnMax } from "@/lib/column-max";
import { clubColor, clubStripeVars } from "@/lib/club-colors";
import type { FootballActivity } from "@/lib/football-events";
import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
const Activity = dynamic(() => import("./FootballPlayerActivity").then(m => m.FootballPlayerActivity), {
  loading: () => <p role="status">Cargando los tiros…</p>,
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
      <button className="studio-action mb-6" onClick={() => setVisible(true)}>Ver los tiros</button>}
  </div>;
}
import { PageIndex } from "./PageIndex";
import { useMemo, useState } from "react";
import {
  aggregatePlayers,
  ageAt,
  metricKeys,
  metricValue,
  percentile,
  RANK_MINUTES,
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
import { control } from "./PlayerShared";
import { PlayerStar } from "./PlayerFollow";
import { Coverage } from "./TeamPlayerStats";
import { Radar, SERIES } from "./immersive/PlayerPlots";
import { Segmented } from "./immersive/kit";
import { Alike } from "./fichas/Alike";
import { Folded } from "./fichas/Folded";
import { PlayerClimb } from "./fichas/PlayerClimb";
import { PlayerSheet } from "./fichas/PlayerSheet";
import { PlayerStrip } from "./fichas/SeasonStrip";
import { FootballTeamLogo, footballCrestSrc } from "./TeamCrest";
import { dayMonth, shirtName } from "@/lib/es-format";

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
  const profiles = [one, two].filter((r) => r.player.position !== "G" && r.minutes >= RANK_MINUTES);
  return (
    <>
      {profiles.length === 2 && (
        <section className="mk mb-6">
          <div className="mk-panel mk-versus">
            <h2>Cómo juega cada uno</h2>
            <p className="mk-legend">
              {profiles.map((r, i) => <span key={r.player.id}><i style={{ background: SERIES[i] }} />{r.player.name}</span>)}
            </p>
            <Radar rows={profiles} cohort={cohort} />
            <p className="mk-note">De 0 a 100, a cuántos de cada cien jugadores de su posición supera cada uno por 90 minutos.</p>
          </div>
        </section>
      )}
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
      <div className="tabla overflow-x-auto rounded-panel border border-border bg-card">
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
const RECENT = [["shots", "Tiros"], ["goals", "Goles"], ["assists", "Asistencias"], ["passes", "Pases"], ["xg", "xG"]] as const;
const KEEPER_RECENT = [["saves", "Paradas"], ["goalsConceded", "Goles encajados"], ["highClaims", "Balones por alto"], ["passes", "Pases"]] as const;
const PERIODS = [["season", pe.season], ["five", pe.five]] as const;
const MODES = [["total", pe.totals], ["game", pe.perGame], ["90", pe.per90]] as const;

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
  const [period, setPeriod] = useState<"season" | "five">("season"),
    [mode, setMode] = useState<MetricMode>("total");
  const [season, rows] = useMemo(() => {
    const all = aggregatePlayers(data.players, data.appearances);
    return [all, period === "season" ? all : aggregatePlayers(data.players, data.appearances, period)];
  }, [data, period]);
  // The board and the match by match tell the same statistic.
  const [chosen, setChosen] = useState<Metric | null>(null);
  const row = rows.find((r) => r.player.id === id), whole = season.find((r) => r.player.id === id);
  if (!row || !whole) return null;
  const log = data.appearances
    .filter((a) => a.playerId === id && a.minutes !== null && a.minutes > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  const similar = data.peers?.[period] ?? similarPlayers(row, rows, period === "five" ? 90 : 180);
  const allGcaKnown = log.every(
    (a) => a.metrics.goals != null && a.metrics.assists != null,
  );
  const team = data.teams.find((t) => t.id === (log[0]?.teamId ?? row.player.teamIds[0])) ?? null;
  const keeper = row.player.position === "G";
  const metric = chosen ?? (keeper ? "saves" : "goals"), usual: readonly (readonly [string, string])[] = keeper ? KEEPER_RECENT : RECENT;
  const games = [...log].reverse().map((entry) => {
    const game = data.matches.find((g) => g.id === entry.matchId);
    const away = game?.homeId !== entry.teamId;
    const rival = data.teams.find((t) => t.id === (away ? game?.homeId : game?.awayId));
    return {
      id: entry.matchId,
      rival: (away ? game?.home : game?.away) ?? "Rival sin dato",
      meta: `${away ? "Fuera" : "En casa"}, ${dayMonth(entry.date)}, ${entry.minutes} min`,
      crest: rival ? footballCrestSrc(rival.localId) : null,
      tla: null,
      href: `${base}/partido/${entry.matchId}`,
      values: entry.metrics as Record<string, number | null>,
    };
  });
  const cover: [string, string][] = [
    ["Minutos", fmt(whole.minutes, 0)],
    ["Partidos", String(whole.matches)],
    ...(keeper
      ? [["Paradas", fmt(whole.totals.saves, 0)], ["Encajados", fmt(whole.totals.goalsConceded, 0)]] as [string, string][]
      : [["Goles", fmt(whole.totals.goals, 0)], ["Asistencias", fmt(whole.totals.assists, 0)]] as [string, string][]),
  ];
  return (
    <>
      <PageIndex
        sections={[
          { label: "Estadísticas", href: "#ficha-estadisticas" },
          { label: "Partido a partido", href: "#ficha-forma" },
          ...(log.length > 1 && allGcaKnown && !keeper
            ? [{ label: "Evolución", href: "#ficha-evolucion" }]
            : []),
          { label: "Tiros", href: "#ficha-actividad" },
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
          { label: "Todos los jugadores", href: `${base}/jugadores` },
        ]}
      />
      <div className="mk ficha-cromo">
        <article className="ficha-card">
          <span className="ficha-card-crest"><FootballTeamLogo id={team?.localId ?? null} name={team?.name ?? "Sin equipo"} size={210} /></span>
          <p>
            {positionLabel(row.player.position)}, {fmt(ageAt(row.player.birth, today), 0)} años
            <span>{nationalityLabel(row.player.nationality) ?? pe.missing}</span>
          </p>
          <strong aria-hidden="true">{shirtName(row.player.name)}</strong>
          <dl>{cover.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </article>
        <section className="mk-panel ficha-style">
          <h2>Cómo juega</h2>
          {data.ranks && whole.minutes >= RANK_MINUTES ? <>
              <Radar rows={[whole]} ranks={data.ranks} color="var(--club-readable, #145c39)" />
              <p className="mk-note">De 0 a 100, a cuántos de cada cien jugadores de su posición supera por 90 minutos. La línea gruesa es la mitad.</p>
            </> : <p className="mk-note">Hace falta haber jugado {RANK_MINUTES} minutos para comparar su perfil.</p>}
          <div className="mk-btn-row">
            <Link className="mk-btn mk-btn-solid" href={`${base}/jugadores?tab=comparar&a=${id}`}>Comparar este jugador</Link>
            <PlayerStar id={id} />
          </div>
        </section>
      </div>
      <section id="ficha-estadisticas" className="mb-10">
        <div className="ficha-head">
          <h2 className="display">Estadísticas</h2>
          <div className="mk ficha-choices">
            <Segmented label={pe.period} value={period} onChange={setPeriod} options={PERIODS} />
            <Segmented label={pe.mode} value={mode} onChange={setMode} options={MODES} />
          </div>
        </div>
        <p className="mb-4 text-sm text-muted">
          {fmt(row.minutes, 0)} minutos en {row.matches} partidos{row.teamIds.length > 0 && " con "}
          {row.teamIds
            .map((id) => data.teams.find((t) => t.id === id)?.name)
            .join(" y ")}
        </p>
        <PlayerSheet row={row} club={team} field={data.field ?? []} mode={mode} recent={period === "five"} metric={metric} onMetric={setChosen} base={base} />
        <p className="mt-4 text-xs text-subtle">{pe.formula}</p>
      </section>
      {log.length > 0 && <section id="ficha-forma" className="mb-10">
        <div className="ficha-head"><h2 className="display">Partido a partido</h2></div>
        <PlayerStrip
          label={`Partidos de ${row.player.name}`}
          chosen={metric} onChoose={(next) => setChosen(next as Metric)}
          metrics={usual.some(([key]) => key === metric) ? usual : [...usual, [metric, pe.metrics[metric]]]}
          games={games}
        />
      </section>}
      {log.length > 1 && allGcaKnown && !keeper && (
        <section id="ficha-evolucion" className="mb-8">
          <div className="ficha-head"><h2 className="display">{pe.evolution}</h2></div>
          <PlayerClimb
            name={row.player.name} color={(team && clubColor("football", { id: team.localId, name: team.name })) ?? "#8b929a"}
            games={games.map((g) => ({ ...g, goals: g.values.goals ?? 0, assists: g.values.assists ?? 0, xg: g.values.xg ?? null, xa: g.values.xa ?? null }))}
          />
        </section>
      )}
      <DeferredActivity
        activity={activity}
        name={row.player.name}
        base={base}
        faced={keeper}
      />
      <section id="ficha-similares" className="mb-8">
        <h2 className="display mb-3 text-2xl font-bold">{pe.similar}</h2>
        <p className="mb-3 text-sm text-muted">{pe.similarity}</p>
        {similar.length ? (
          <Alike id={id} name={row.player.name} team={team} similar={similar} teams={data.teams} base={base} />
        ) : (
          <p className="p-4 text-muted">{pe.noSimilar}</p>
        )}
      </section>
      <h2 id="ficha-partidos" className="display mb-3 text-2xl font-bold">
        {pe.recent}
      </h2>
      <Folded count={log.length} what="partidos"><div className="tabla overflow-x-auto rounded-panel border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2">
            <tr>
              {[
                pe.match,
                pe.minutes,
                pe.metrics.goals,
                pe.metrics.assists,
                pe.metrics.xg,
              ].map((h, i) => (
                <th scope="col" className={i ? "tabla-num" : undefined} key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {log.map((r) => {
              const m = data.matches.find((m) => m.id === r.matchId), away = m?.homeId !== r.teamId;
              const rival = data.teams.find((t) => t.id === (away ? m?.homeId : m?.awayId));
              return (
                <tr key={r.matchId} style={clubStripeVars(rival ? clubColor("football", { id: rival.localId, name: rival.name }) : null)}>
                  <WhoCell name={(away ? m?.home : m?.away) ?? "Rival sin dato"} href={`${base}/partido/${r.matchId}`} note={`${away ? "Fuera" : "En casa"}, ${dayMonth(r.date)}`}
                    badge={rival && <FootballTeamLogo id={rival.localId} name={rival.name} size={34} />} />
                  <FigureCell value={r.minutes} max={90}>{fmt(r.minutes, 0)}</FigureCell>
                  {(["goals", "assists", "xg"] as Metric[]).map((k) => (
                    <FigureCell key={k} value={r.metrics[k]} max={columnMax(log.map((x) => x.metrics[k]))}>
                      {fmt(r.metrics[k])}
                    </FigureCell>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        {!log.length && <p className="p-4">{pe.empty}</p>}
      </div></Folded>
      <div className="mt-8"><Coverage data={data} /></div>
    </>
  );
}
