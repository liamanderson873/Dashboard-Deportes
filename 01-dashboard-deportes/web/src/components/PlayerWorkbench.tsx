"use client";

import { useEffect, useMemo, useState } from "react";
import {
  playerRows,
  ageAt,
  metricKeys,
  metricValue,
  type Metric,
  type MetricMode,
  type PlayerData,
} from "@/lib/player-analytics";
import { pe } from "@/lib/players-es";
import { competitionBySlug } from "@/lib/competitions";
import { nationalityLabel } from "@/lib/translate";
import { togglePersonal } from "@/lib/personal-state";
import { FootballTeamLogo } from "./TeamCrest";
import { PlayerCompare, type Side } from "./PlayerCompare";
import { searchPlayers } from "@/lib/player-browsing";
import { LineupPitch } from "./LineupPitch";
import { MatchCards } from "./UpcomingMatchCards";
import { Empty, Field, button, control, usePersonal } from "./PlayerShared";
import { Coverage } from "./TeamPlayerStats";
import { PlayerTable } from "./PlayerTable";
import { PlayerAlbum } from "./immersive/PlayerAlbum";
import { FollowedAlbum, PickScore, type ScoredMatch } from "./immersive/Personal";
import { Segmented } from "./immersive/kit";

export { PlayerStar, TeamFollow } from "./PlayerFollow";
export { TeamPlayerStats, Coverage } from "./TeamPlayerStats";
export { PlayerProfile } from "./PlayerProfile";

export function PlayerWorkbench({
  data,
  base,
  today,
  now,
  initial = {},
  surface = "players",
  forecasts = [],
}: {
  forecasts?: ScoredMatch[];
  data: PlayerData;
  base: string;
  today: string;
  now: string;
  initial?: Record<string, string>;
  surface?: "players" | "following" | "lineup";
}) {
  const [tab, setTab] = useState(
    surface === "following"
      ? "favoritos"
      : surface === "lineup"
        ? "once"
        : initial.tab === "comparar"
          ? "comparar"
          : "explorar",
  );
  const [query, setQuery] = useState(initial.q ?? ""),
    [team, setTeam] = useState(initial.team ?? ""),
    [country, setCountry] = useState(initial.pais ?? ""),
    [position, setPosition] = useState(initial.pos ?? "");
  const [minimum, setMinimum] = useState(initial.min ?? "180"),
    [maxAge, setMaxAge] = useState(initial.age ?? ""),
    [sort, setSort] = useState<Metric | "minutes">(
      Object.hasOwn(pe.metrics, initial.sort ?? "")
        ? (initial.sort as Metric)
        : initial.sort === "minutes"
          ? "minutes"
          : "goals",
    );
  const [period, setPeriod] = useState<"season" | "five">(
      initial.period === "five" ? "five" : "season",
    ),
    [mode, setMode] = useState<MetricMode>(initial.mode === "90" ? "90" : initial.mode === "game" ? "game" : "total");
  const [view, setView] = useState<"list" | "album">(initial.vista === "album" ? "album" : "list");
  const per90 = mode === "90";
  const home = base.split("/")[1];
  const [[a, b], setSides] = useState<[Side, Side]>(() => [
    { league: competitionBySlug(initial.la ?? "")?.slug ?? home, id: initial.a ?? "" },
    { league: competitionBySlug(initial.lb ?? "")?.slug ?? home, id: initial.b ?? "" },
  ]);
  const { state, update, failed } = usePersonal();
  const min = Math.max(0, Number(minimum) || 0);
  const rows = useMemo(
    () =>
      playerRows(
        data,
        period,
        Number(team) || undefined,
      ),
    [data, period, team],
  );
  // Each filter on its own, so that country and position can offer only what the others leave.
  const filters: Record<string, (r: (typeof rows)[number]) => boolean> = {
    query: (r) => searchPlayers([r.player], query).length > 0,
    team: (r) => !team || r.player.teamIds.includes(Number(team)) || r.teamIds.includes(Number(team)),
    country: (r) => !country || r.player.nationality === country,
    position: (r) => !position || r.player.position === position,
    minutes: (r) => r.minutes >= min,
    age: (r) => !maxAge || (ageAt(r.player.birth, today) ?? Infinity) <= Number(maxAge),
  };
  const passing = (except?: string) => rows.filter((r) => Object.entries(filters).every(([name, passes]) => name === except || passes(r)));
  const countries = new Map<string, number>(), positions = new Map<string, number>();
  if (country) countries.set(country, 0);
  for (const { player } of passing("country")) if (player.nationality) countries.set(player.nationality, (countries.get(player.nationality) ?? 0) + 1);
  for (const { player } of passing("position")) if (player.position) positions.set(player.position, (positions.get(player.position) ?? 0) + 1);
  const narrowed = Boolean(query || team || country || position || maxAge || period === "five" || minimum !== "180");
  const filtered = passing()
    .sort((a, b) => {
      const av = sort === "minutes" ? a.minutes : metricValue(a, sort, mode),
        bv = sort === "minutes" ? b.minutes : metricValue(b, sort, mode);
      return av === null
        ? bv === null
          ? a.player.id - b.player.id
          : 1
        : bv === null
          ? -1
          : bv - av || a.player.name.localeCompare(b.player.name);
    });
  useEffect(() => {
    if (surface !== "players") return;
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({
      tab,
      q: query,
      team,
      pais: country,
      pos: position,
      min: minimum,
      age: maxAge,
      sort,
      period,
      mode,
      a: a.id,
      la: a.league === home ? "" : a.league,
      b: b.id,
      lb: b.league === home ? "" : b.league,
      vista: view === "album" ? "album" : "",
    })) {
      if (v) p.set(k, v);
    }
    window.history.replaceState(
      window.history.state,
      "",
      `${base}/jugadores?${p}`,
    );
  }, [
    base,
    home,
    tab,
    query,
    team,
    country,
    position,
    minimum,
    maxAge,
    sort,
    period,
    mode,
    a,
    b,
    view,
    surface,
  ]);
  const star = (id: number) => update((s) => togglePersonal(s, "players", id));
  return (
    <>
      <Coverage data={data} />
      {surface === "players" && (
        <nav aria-label={pe.title} className={`scroll-row mb-6 gap-2 ${tab === "comparar" ? "hidden xl:flex" : "flex"}`}>
          {Object.entries(pe.tabs)
            .filter(([id]) => id === "explorar" || id === "comparar")
            .map(([id, label]) => (
              <button
                type="button"
                key={id}
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
                className={`${button} shrink-0 ${tab === id ? "!border-accent !bg-accent-soft !text-accent" : ""}`}
              >
                {label}
              </button>
            ))}
        </nav>
      )}
      {failed && (
        <p role="status" className="mb-4 text-loss">
          {pe.storageError}
        </p>
      )}
      {tab === "comparar" && (
        <>
          <div className="statistics-controls">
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
            <Field label={pe.minMinutes}>
              <input
                className={control}
                type="number"
                min="0"
                max="10000"
                step="30"
                value={minimum}
                onChange={(e) => setMinimum(e.target.value)}
              />
            </Field>
          </div>
          <p className="mb-5 max-w-4xl text-xs leading-relaxed text-subtle">
            {pe.formula}
          </p>
          {per90 && min < (period === "five" ? 90 : 180) && (
            <p role="status" className="mb-4 text-sm text-loss">
              {pe.smallSample}
            </p>
          )}
        </>
      )}
      {!data.players.length &&
      tab !== "once" &&
      tab !== "favoritos" &&
      tab !== "partidos" ? (
        <Empty />
      ) : null}
      {tab === "explorar" && (
        <>
          {/* Same filter pattern as Estadísticas: the essentials stay visible, the rest folds away. */}
          <div className="statistics-controls player-filters">
            <Field label={pe.search}>
              <input
                className={control}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </Field>
            <Field label={pe.team}>
              <select
                className={control}
                value={team}
                onChange={(e) => setTeam(e.target.value)}
              >
                <option value="">{pe.all}</option>
                {data.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="País">
              <select
                className={control}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              >
                <option value="">{pe.all}</option>
                {[...countries].map(([id, n]) => ({ id, n, name: nationalityLabel(id)! })).sort((x, y) => x.name.localeCompare(y.name, "es")).map(({ id, n, name }) => (
                  <option key={id} value={id}>{name} ({n})</option>
                ))}
              </select>
            </Field>
            <Field label={pe.position}>
              <select
                className={control}
                value={position}
                onChange={(e) => setPosition(e.target.value)}
              >
                <option value="">{pe.all}</option>
                {Object.entries(pe.positions).map(([id, name]) => (
                  <option key={id} value={id}>{name} ({positions.get(id) ?? 0})</option>
                ))}
              </select>
            </Field>
            <Field label={pe.order}>
              <select
                className={control}
                value={sort}
                onChange={(e) => setSort(e.target.value as Metric | "minutes")}
              >
                <option value="minutes">{pe.minutes}</option>
                {metricKeys.map((k) => (
                  <option key={k} value={k}>
                    {pe.metrics[k]}
                  </option>
                ))}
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
            <details
              className="statistics-more"
              open={Boolean(
                maxAge || period === "five" || minimum !== "180",
              )}
            >
              <summary>Más filtros</summary>
              <div className="statistics-more-grid">
                <Field label={pe.period}>
                  <select
                    className={control}
                    value={period}
                    onChange={(e) =>
                      setPeriod(e.target.value as "season" | "five")
                    }
                  >
                    <option value="season">{pe.season}</option>
                    <option value="five">{pe.five}</option>
                  </select>
                </Field>
                <Field label={pe.minMinutes}>
                  <input
                    className={control}
                    type="number"
                    min="0"
                    max="10000"
                    step="30"
                    value={minimum}
                    onChange={(e) => setMinimum(e.target.value)}
                  />
                </Field>
                <Field label={pe.maxAge}>
                  <input
                    className={control}
                    type="number"
                    min="15"
                    max="60"
                    value={maxAge}
                    onChange={(e) => setMaxAge(e.target.value)}
                  />
                </Field>
              </div>
            </details>
          </div>
          <p className="mb-5 max-w-4xl text-xs leading-relaxed text-subtle">
            {pe.formula}
          </p>
          {per90 && min < (period === "five" ? 90 : 180) && (
            <p role="status" className="mb-4 text-sm text-loss">
              {pe.smallSample}
            </p>
          )}
          <div className="player-found">
            <p role="status">
              <b>{filtered.length}</b> {filtered.length === 1 ? "jugador" : "jugadores"} de {data.players.length}{min > 0 && `, con ${min} minutos o más`}
            </p>
            {narrowed && (
              <button
                type="button"
                className={button}
                onClick={() => {
                  setQuery("");
                  setTeam("");
                  setCountry("");
                  setPosition("");
                  setMinimum("180");
                  setMaxAge("");
                  setPeriod("season");
                }}
              >
                {pe.reset}
              </button>
            )}
            <div className="mk">
              <Segmented label="Cómo verlos" value={view} onChange={setView} options={[["list", "Lista"], ["album", "Álbum"]]} />
            </div>
          </div>
          {view === "album" ? (
            <PlayerAlbum
              key={`${query}|${team}|${country}|${position}|${sort}|${mode}|${period}`}
              rows={filtered}
              cohort={rows}
              teams={data.teams}
              base={base}
              starred={state.players}
              onStar={star}
            />
          ) : (
            <PlayerTable
              rows={filtered}
              base={base}
              teams={data.teams}
              per90={mode}
              extraMetric={sort === "minutes" ? undefined : sort}
              sort={sort}
              onSort={setSort}
              starred={state.players}
              onStar={star}
            />
          )}
        </>
      )}
      {tab === "comparar" && (
        <PlayerCompare
          data={data}
          base={base}
          sides={[a, b]}
          onSide={(index, side) => setSides(index ? [a, side] : [side, b])}
          period={period}
          mode={mode}
          minimum={Math.max(min, period === "five" ? 90 : 180)}
        />
      )}
      {tab === "favoritos" && (
        <>
          <FollowedAlbum
            rows={rows.filter((r) => state.players.includes(r.player.id))}
            cohort={rows}
            teams={data.teams}
            base={base}
            starred={state.players}
            onStar={star}
          />
          <PickScore matches={forecasts} base={base} />
          <h2 className="display mb-3 text-2xl font-bold text-fg">
            {pe.favoriteTeams}
          </h2>
          <p className="mb-4 text-sm text-muted">
            Sigue tus equipos para reunir aquí sus próximos encuentros.
          </p>
          <details
            className="mb-6 rounded-panel border border-border bg-card p-4"
            open={state.teams.length === 0}
          >
            <summary className="min-h-11 cursor-pointer font-semibold">
              Gestionar equipos (
              {data.teams.filter((t) => state.teams.includes(t.id)).length}{" "}
              seguidos en esta liga)
            </summary>
            <div className="mb-8 flex flex-wrap gap-2">
              {data.teams.map((t) => (
                <button
                  key={t.id}
                  className={`${button} ${state.teams.includes(t.id) ? "!border-accent !text-accent" : ""}`}
                  aria-pressed={state.teams.includes(t.id)}
                  onClick={() =>
                    update((s) => togglePersonal(s, "teams", t.id))
                  }
                >
                  <span className="mr-2">
                    <FootballTeamLogo id={t.localId} name={t.name} />
                  </span>
                  {state.teams.includes(t.id) ? "★" : "☆"} {t.name}
                </button>
              ))}
            </div>
          </details>
          <h2 className="display mb-3 text-2xl font-bold text-fg">{pe.favorites}</h2>
          <p className="mb-3 text-sm text-subtle">
            {pe.savedLocal} Se muestran los jugadores de esta liga.
          </p>
          {state.players.length === 0 ? (
            <p className="p-4 text-fg">{pe.noFavorites}</p>
          ) : (
            <PlayerTable
              rows={rows.filter((r) => state.players.includes(r.player.id))}
              base={base}
              teams={data.teams}
              per90={false}
              starred={state.players}
              onStar={star}
            />
          )}
          {state.teams.length > 0 && (
            <MatchCards
              data={{
                ...data,
                matches: data.matches.filter(
                  (m) =>
                    state.teams.includes(m.homeId) ||
                    state.teams.includes(m.awayId),
                ),
              }}
              base={base}
              now={now}
            />
          )}
        </>
      )}
      {tab === "once" && (
        <LineupPitch base={base} data={data} state={state} update={update} />
      )}
    </>
  );
}
