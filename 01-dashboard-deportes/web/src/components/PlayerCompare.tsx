"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "@/components/Link";
import { clothFor, duelColors, inkFor, plainCloth } from "@/lib/cloth";
import { COMPETITIONS, competitionBySlug } from "@/lib/competitions";
import { leaders } from "@/lib/cromos";
import { vars } from "@/lib/css-vars";
import { shirtName } from "@/lib/es-format";
import { lookOf } from "@/lib/league-look";
import { isPlayerPercentage, metricValue, percentile, playerRows, RANK_MINUTES, type Aggregate, type Metric, type MetricMode, type PlayerData } from "@/lib/player-analytics";
import { aheadIn, tally } from "@/lib/player-duel";
import { PLAYER_ASPECTS } from "@/lib/player-sheet";
import { fmt, pe, playerLine } from "@/lib/players-es";
import { ShirtBack, type Print } from "./fichas/ClubCloth";
import { Flaps, Segmented, useMotionOn } from "./immersive/kit";
import { clubOf } from "./immersive/PlayerAlbum";
import { Radar } from "./immersive/PlayerPlots";
import { useLoaded } from "./immersive/use-shots";
import { LeagueLogo } from "./LeagueLogo";
import { PlayerPicker } from "./PlayerPicker";
import { Empty } from "./PlayerShared";
import { FootballTeamLogo } from "./TeamCrest";
import { Coverage } from "./TeamPlayerStats";

type Period = "season" | "five";
type Club = { localId: number | null; name: string };
/** One of the two players: the league to look in and who it is. */
type Side = { league: string; id: string };
const LABELS = [pe.compareA, pe.compareB];
/** What makes a player of each position stand out, to suggest whom to compare. */
const LEADING: Record<string, Metric> = { G: "saves", D: "recoveries", M: "keyPasses", F: "goals" };
/** One pair for each of these: its two first players in the league. */
const PAIRS = [["goals", "Goles"], ["assists", "Asistencias"], ["dribbles", "Regates"], ["tackles", "Entradas"], ["saves", "Paradas"]] as const satisfies readonly (readonly [Metric, string])[];
const read = (response: Response) => response.json() as Promise<PlayerData>;

/** The league of the page is already here; any other is only asked for when it is chosen. */
function useSide({ league, id }: Side, base: string, own: PlayerData, period: Period) {
  const [, home, season] = base.split("/");
  const other = useLoaded(league === home ? null : `/api/jugadores/${league}/${season}`, read);
  const state = league === home ? "ready" : other.state;
  const data = league === home ? own : other.state === "ready" ? other.data : null;
  const rows = useMemo(() => (data ? playerRows(data, period) : []), [data, period]);
  const row = rows.find((r) => r.player.id === Number(id)), teams = data?.teams ?? [];
  return {
    slug: league, id, state, rows, row, teams, players: data?.players ?? [], base: `/${league}/${season}`, league: competitionBySlug(league)!.name,
    club: row && clubOf(row, teams), number: row ? data?.numbers?.[row.player.id] ?? null : null,
  };
}
type SideData = ReturnType<typeof useSide>;

type Duel = {
  data: PlayerData; home: string; today: string; sides: [SideData, SideData]; season: Aggregate[];
  onSide: (index: number, side: Side) => void; onPair: (ids: number[]) => void;
  period: Period; setPeriod: (period: Period) => void; mode: MetricMode; setMode: (mode: MetricMode) => void; minimum: string; setMinimum: (minimum: string) => void;
};
const DuelContext = createContext<Duel | null>(null);
const useDuel = () => useContext(DuelContext)!;

/** Who is compared and how, for the header and for the figures under it. It opens with the two first scorers of the league. */
export function PlayerCompare({ data, base, today, initial = {}, children }: { data: PlayerData; base: string; today: string; initial?: Record<string, string>; children: ReactNode }) {
  const home = base.split("/")[1];
  const season = useMemo(() => playerRows(data), [data]);
  const [[a, b], setSides] = useState<[Side, Side]>(() => {
    const asked = ["a", "b", "la", "lb"].some((key) => initial[key]), first = asked ? [] : leaders(season, "goals", 2);
    return [
      { league: competitionBySlug(initial.la ?? "")?.slug ?? home, id: initial.a ?? String(first[0]?.player.id ?? "") },
      { league: competitionBySlug(initial.lb ?? "")?.slug ?? home, id: initial.b ?? String(first[1]?.player.id ?? "") },
    ];
  });
  const [period, setPeriod] = useState<Period>(initial.period === "five" ? "five" : "season");
  const [mode, setMode] = useState<MetricMode>(initial.mode === "90" || initial.mode === "game" ? initial.mode : "total");
  const [minimum, setMinimum] = useState(initial.min ?? "180");
  const one = useSide(a, base, data, period), two = useSide(b, base, data, period);

  useEffect(() => {
    const query = new URLSearchParams({ tab: "comparar" });
    for (const [key, value] of Object.entries({
      a: a.id, la: a.league === home ? "" : a.league, b: b.id, lb: b.league === home ? "" : b.league,
      period: period === "season" ? "" : period, mode: mode === "total" ? "" : mode, min: minimum === "180" ? "" : minimum,
    })) if (value) query.set(key, value);
    window.history.replaceState(window.history.state, "", `${base}/jugadores?${query}`);
  }, [a, b, base, home, period, mode, minimum]);

  return (
    <DuelContext value={{
      data, home, today, season, sides: [one, two], period, setPeriod, mode, setMode, minimum, setMinimum,
      onSide: (index, side) => setSides(index ? [a, side] : [side, b]),
      onPair: ([x, y]) => setSides([{ league: home, id: String(x) }, { league: home, id: String(y) }]),
    }}>{children}</DuelContext>
  );
}

/** What each shirt has printed. The one of a player still to be chosen is plain, in the colour of the league. */
const printOf = ({ slug, row, club, number }: SideData): Print => row && club
  ? { cloth: clothFor({ id: club.localId, name: club.name }), ink: inkFor({ id: club.localId, name: club.name }), name: row.player.name, number }
  : { cloth: plainCloth(lookOf(slug).lit), ink: "#ffffff", name: "", number: null };

/** Header of the comparison: the shirts of both, sewn together, and each one's name, where it can be changed. */
export function CompareStage({ title, subtitle, season }: { title: string; subtitle: string; season: ReactNode }) {
  const { sides } = useDuel();
  return (
    <header id="contenido" className="duel-stage full-bleed scroll-mt-28">
      <ShirtBack {...printOf(sides[0])} rival={printOf(sides[1])} />
      <div className="duel-top">
        <div><h1 className="display">{title}</h1><p>{subtitle}</p></div>
        {season}
      </div>
      <div className="duel-sides">{sides.map((_, i) => <Chooser key={i} index={i} />)}</div>
    </header>
  );
}

function Chooser({ index }: { index: number }) {
  const { sides, onSide, today } = useDuel();
  const side = sides[index], { slug, state, row, club } = side, rival = sides[1 - index];
  const metric = LEADING[rival.row?.player.position ?? "F"] ?? "goals";
  const ideas = row ? [] : leaders(side.rows.filter((r) => r !== rival.row && (!rival.row || r.player.position === rival.row.player.position)), metric, 5);
  return (
    <div className="duel-side" role="group" aria-label={LABELS[index]}>
      <label className="duel-league">
        <span className="sr-only">Liga del {LABELS[index].toLowerCase()}</span>
        <LeagueLogo slug={slug} size={26} />
        <select value={slug} onChange={(e) => onSide(index, { league: e.target.value, id: "" })}>
          {COMPETITIONS.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </label>
      <div className="duel-name" style={vars({ "--n": Math.max(9, row?.player.name.length ?? 0) })}>
        <PlayerPicker label={LABELS[index]} players={side.players} teams={side.teams} disabled={state !== "ready"} value={side.id} onChange={(id) => onSide(index, { league: slug, id })} />
      </div>
      {row && club ? (
        <p className="duel-club">
          <FootballTeamLogo id={club.localId} name={club.name} size={40} />
          <span><b>{club.name}</b><small>{playerLine(row.player, today)}</small></span>
          <Link href={`${side.base}/jugador/${row.player.id}`}>Ver su ficha</Link>
        </p>
      ) : state === "loading" ? <p role="status">Cargando los jugadores de {side.league}…</p>
        : state === "failed" ? <p role="alert">Los jugadores de {side.league} no han llegado. Elige otra liga y vuelve a esta para pedirlos de nuevo.</p>
        : !side.players.length ? <p role="status">No hay jugadores de {side.league} en esta temporada.</p>
        : ideas.length > 0 && (
          <div className="duel-ideas">
            <p>Con más {pe.metrics[metric].toLowerCase()}</p>
            <ul>{ideas.map((r) => { const { localId, name } = clubOf(r, side.teams); return (
              <li key={r.player.id}><button type="button" onClick={() => onSide(index, { league: slug, id: String(r.player.id) })}><FootballTeamLogo id={localId} name={name} size={24} />{r.player.name}<b>{fmt(r.totals[metric])}</b></button></li>
            ); })}</ul>
          </div>
        )}
    </div>
  );
}

/** Everything under the header: pairs to start from, how to count and the figures of both. */
export function CompareFigures() {
  const { data, home, sides, season, onPair, period, setPeriod, mode, setMode, minimum, setMinimum } = useDuel();
  const [aspect, setAspect] = useState("");
  const [one, two] = sides, sameLeague = one.slug === two.slug, least = period === "five" ? 90 : 180, enough = Math.max(Number(minimum) || 0, least);
  const pairs = PAIRS.flatMap(([metric, label]) => { const pair = leaders(season, metric, 2); return pair.length === 2 ? [{ metric, label, pair }] : []; });
  if (!data.players.length && sameLeague && !one.players.length) return <Empty />;
  return (
    <section className="mk duel" aria-label="Las cifras de los dos">
      {pairs.length > 0 && (
        <div className="duel-pairs">
          <h2>Los dos primeros en</h2>
          <ul>{pairs.map(({ metric, label, pair }) => (
            <li key={metric}>
              <button type="button" aria-pressed={pair.every((r, i) => sides[i].slug === home && sides[i].id === String(r.player.id))} onClick={() => { onPair(pair.map((r) => r.player.id)); setAspect(PLAYER_ASPECTS.find((a) => a.keys.includes(metric))!.id); }}>
                <b>{label}</b>
                <span>{pair.map((r) => { const { localId, name } = clubOf(r, data.teams); return <span key={r.player.id}><FootballTeamLogo id={localId} name={name} size={22} />{shirtName(r.player.name)}</span>; })}</span>
              </button>
            </li>
          ))}</ul>
        </div>
      )}
      <div className="duel-bar">
        <Segmented label={pe.period} value={period} onChange={setPeriod} options={[["season", pe.season], ["five", pe.five]]} />
        <Segmented label={pe.mode} value={mode} onChange={setMode} options={[["total", pe.totals], ["game", pe.perGame], ["90", pe.per90]]} />
      </div>
      {!one.row || !two.row || !one.club || !two.club ? <p className="duel-hint">{pe.compareHint}</p>
        : sameLeague && one.id === two.id ? <p role="status" className="duel-hint">{pe.samePlayer}</p>
        : (
          <Comparison
            one={one.row} two={two.row} mode={mode} aspect={aspect} onAspect={setAspect} minimum={enough} cohort={sameLeague ? one.rows : [...one.rows, ...two.rows]}
            sides={[{ base: one.base, league: one.league, club: one.club }, { base: two.base, league: two.league, club: two.club }]}
          >
            <label className="duel-least">Cuentan los que llevan <input type="number" min={least} max="10000" step="30" value={minimum} onChange={(e) => setMinimum(e.target.value)} aria-label={pe.minMinutes} /> minutos o más.</label>
          </Comparison>
        )}
      <Coverage data={data} />
    </section>
  );
}

const show = (metric: Metric, value: number | null) => fmt(value) + (value !== null && isPlayerPercentage(metric) ? " %" : "");

/** Every statistic of two players in mirror: the figure of each one at its side and the bar growing from the middle. */
export function Comparison({ one, two, mode, aspect, onAspect, cohort, minimum, sides, children }: {
  one: Aggregate;
  two: Aggregate;
  mode: MetricMode;
  /** Side of the game on show; empty for the first that suits both. */
  aspect: string;
  onAspect: (aspect: string) => void;
  cohort: Aggregate[];
  minimum: number;
  /** Where each one plays. */
  sides: [{ base: string; league: string; club: Club }, { base: string; league: string; club: Club }];
  /** Who enters in the percentiles. */
  children?: ReactNode;
}) {
  const motion = useMotionOn();
  const rows = [one, two], keepers = rows.filter((r) => r.player.position === "G").length;
  const [mine, other] = sides.map(({ club }) => ({ id: club.localId, name: club.name })), colours = duelColors(mine, other);
  // Saves say nothing of two outfield players, nor goals of two keepers.
  const aspects = PLAYER_ASPECTS.filter((a) => (a.id === "porteria" ? keepers > 0 : a.id !== "ataque" || keepers < 2)), groups = [...aspects, { id: "todo", label: "Todo", keys: aspects.flatMap((a) => a.keys) }];
  const group = groups.find((g) => g.id === aspect) ?? groups.find((g) => g.id === (keepers === 2 ? "porteria" : "ataque"))!;
  const score = tally(one, two, group.keys, mode), leagues = [...new Set(sides.map((side) => side.league))];
  const short = rows.filter((r) => r.minutes < RANK_MINUTES).map((r) => `${r.player.name} lleva ${fmt(r.minutes, 0)}`), few = mode === "90" ? rows.filter((r) => r.minutes < minimum) : [];
  const head = (i: 0 | 1) => (
    <th scope="col">
      <span className="duel-head">
        <FootballTeamLogo id={sides[i].club.localId} name={sides[i].club.name} size={46} />
        <span>
          <Link className="entity-link" href={`${sides[i].base}/jugador/${rows[i].player.id}`}>{rows[i].player.name}</Link>
          <small>{sides[i].club.name}, {sides[i].league}</small>
        </span>
      </span>
    </th>
  );
  const cell = (key: Metric | "minutes", i: 0 | 1) => {
    const values = rows.map((r) => (key === "minutes" ? r.minutes : metricValue(r, key, mode))), value = values[i];
    const place = key === "minutes" ? null : percentile(rows[i], cohort, key, minimum), known = key === "minutes" ? rows[i].matches : rows[i].coveredMatches[key];
    const notes = [place && `percentil ${fmt(place.value, 0)}`, value !== null && known < rows[i].matches && `${known} de ${rows[i].matches} ${pe.observed}`].filter(Boolean);
    return (
      <td data-behind={(key !== "minutes" && aheadIn(one, two, key, mode) === 1 - i) || undefined}>
        <span className="duel-figure">
          <span><strong>{key === "minutes" ? fmt(value, 0) : show(key, value)}</strong>{notes.length > 0 && <small>{notes.join(", ")}</small>}</span>
          <i style={vars({ "--w": (value ?? 0) / (Math.max(...values.map((v) => v ?? 0)) || 1) })} />
        </span>
      </td>
    );
  };
  return (
    <div className="duel-body" style={vars({ "--one": colours[0], "--two": colours[1] })}>
      <figure className="duel-profile">
        <h2>Cómo juega cada uno</h2>
        {keepers === 1 ? <p>Un portero y un jugador de campo no se miden en lo mismo, así que no hay perfil común.</p>
          : short.length ? <p>El perfil sale a partir de {RANK_MINUTES} minutos: {short.join(" y ")}.</p>
          : <>
              <p className="mk-legend">{rows.map((r, i) => <span key={i}><i style={{ background: colours[i] }} />{r.player.name}</span>)}</p>
              <Radar rows={rows} cohort={cohort} colors={colours} />
              <figcaption>De 0 a 100, a cuántos de cada cien jugadores de su posición supera cada uno por 90 minutos.</figcaption>
            </>}
      </figure>
      <div className="duel-figures">
        <div className="duel-aspects">
          <Segmented label="Aspecto del juego" value={group.id} onChange={onAspect} options={groups.map(({ id, label, keys }) => { const [a, b] = tally(one, two, keys, mode); return [id, <>{label} <b>{a}-{b}</b></>] as const; })} />
        </div>
        <table className="duel-table">
          <caption className="sr-only">{pe.tabs.comparar}: {group.label}</caption>
          <thead>
            <tr>
              {head(0)}
              <th scope="col">
                <span className="duel-score" aria-hidden="true"><Flaps text={String(score[0])} motion={motion} /><i>-</i><Flaps text={String(score[1])} motion={motion} /></span>
                <small>Estadísticas en las que va por delante cada uno</small>
                <span className="sr-only">{one.player.name}, {score[0]}. {two.player.name}, {score[1]}.</span>
              </th>
              {head(1)}
            </tr>
          </thead>
          <tbody>
            <tr>{cell("minutes", 0)}<th scope="row">{pe.minutes}</th>{cell("minutes", 1)}</tr>
            {group.keys.map((key) => <tr key={key}>{cell(key, 0)}<th scope="row">{pe.metrics[key]}</th>{cell(key, 1)}</tr>)}
          </tbody>
        </table>
        {few.length > 0 && <p role="status" className="duel-few">{few.map((r) => `${r.player.name} lleva ${fmt(r.minutes, 0)} minutos`).join(" y ")}: con tan pocos, un solo partido cambia mucho sus cifras por 90.</p>}
        <p className="duel-note">En faltas, tarjetas, pérdidas y errores va por delante quien menos tiene. El percentil dice a cuántos de cada cien jugadores de su posición supera. {children}{leagues.length > 1 && ` ${pe.acrossLeagues(leagues.join(" y "))}`}</p>
        <details className="duel-method"><summary>Cómo se calcula</summary><p>{pe.formula}</p><p>{pe.percentile}</p></details>
      </div>
    </div>
  );
}
