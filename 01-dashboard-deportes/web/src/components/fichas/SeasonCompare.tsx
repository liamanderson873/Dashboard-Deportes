"use client";

import { useMemo, useState } from "react";
import { clubColor } from "@/lib/club-colors";
import { competitionByCode, formatSeason, pointsForWin } from "@/lib/competitions";
import { vars } from "@/lib/css-vars";
import type { HistoryTeam } from "@/lib/queries/history";
import { climbOf, firstRival, runKey, type SeasonRun } from "@/lib/season-history";
import { FootballTeamLogo } from "../TeamCrest";
import { Climb } from "./Climb";

/** Told apart by lightness as well as hue; the crest and the season name them too. */
const TONES = ["#ffd35a", "#8fd0ff", "#ff9d8a", "#d9b8ff"];
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Leaves out the tones that look like the club's own colour. */
const tonesFor = (club: string) => TONES.filter((tone) => Math.hypot(...channels(tone).map((c, i) => c - channels(club)[i])) > 95).slice(0, 3);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const signed = (n: number) => (n === 0 ? "=" : `${n > 0 ? "+" : "−"}${Math.abs(n)}`);

/** This season's points next to other seasons of the club, or of any other club. */
export function SeasonCompare({ runs, teams, me, season }: { runs: SeasonRun[]; teams: HistoryTeam[]; me: number; season: number }) {
  const mine = runs.find((run) => run.id === me && run.season === season)!;
  const first = useMemo(() => firstRival(runs, mine), [runs, mine]);
  const [picked, setPicked] = useState<(string | null)[]>([first ? runKey(first) : null, null, null]);
  const [focus, setFocus] = useState(first ? runKey(first) : "");
  const [club, setClub] = useState(first?.id ?? me);
  const [at, setAt] = useState(mine.results.length);
  const byKey = useMemo(() => new Map(runs.map((run) => [runKey(run), run])), [runs]);
  const info = useMemo(() => new Map(teams.map((team) => [team.id, team])), [teams]);
  const points = useMemo(() => new Map(runs.map((run) => [runKey(run), climbOf(run.results, pointsForWin(run.competition, run.season))])), [runs]);

  const home = info.get(me)!, colour = clubColor("football", home) ?? "#8b929a", tones = tonesFor(colour);
  const own = points.get(runKey(mine))!, now = own.length - 1;
  const full = 2 * (new Set(runs.filter((run) => run.season === season && run.competition === mine.competition).map((run) => run.id)).size - 1);
  const pace = now >= 5 && now < full ? Math.round((own[now] / now) * full) : null;
  const shown = picked.flatMap((key, slot) => {
    const run = key ? byKey.get(key) : undefined;
    return run ? [{ key: key!, run, values: points.get(key!)!, color: tones[slot], team: info.get(run.id)! }] : [];
  });
  const rival = shown.find((one) => one.key === focus) ?? shown[0];
  const nameOf = (run: SeasonRun) => (run.id === me ? formatSeason(run.season) : `${info.get(run.id)!.short} ${formatSeason(run.season)}`);
  const toggle = (key: string) => {
    if (picked.includes(key)) {
      setPicked(picked.map((one) => (one === key ? null : one)));
      return;
    }
    // Each line keeps its colour while others come and go; with the three taken, the last one makes room.
    const free = picked.indexOf(null), slot = free < 0 ? picked.length - 1 : free;
    setPicked(picked.map((one, i) => (i === slot ? key : one)));
    setFocus(key);
  };
  const upTo = (values: number[]) => values[Math.min(at, values.length - 1)];
  const both = rival ? Math.min(at, now, rival.values.length - 1) : at;
  const gap = rival ? own[both] - rival.values[both] : 0;
  const years = runs.filter((run) => run.id === club && runKey(run) !== runKey(mine)).sort((a, b) => b.season - a.season);
  const groups = useMemo(() => {
    const latest = new Map<number, SeasonRun>();
    for (const run of runs) if ((latest.get(run.id)?.season ?? 0) < run.season) latest.set(run.id, run);
    return Map.groupBy(teams, (team) => competitionByCode(latest.get(team.id)!.competition).name);
  }, [runs, teams]);

  return (
    <div className="ficha-compare" >
      <div className="ficha-chase-read">
        <p><FootballTeamLogo id={me} name={home.name} size={54} /><b>{upTo(own)}</b><span>puntos en {formatSeason(season)}, {plural(Math.min(at, now), "partido", "partidos")}</span></p>
        {rival && <p><FootballTeamLogo id={rival.run.id} name={rival.team.name} size={54} /><b>{upTo(rival.values)}</b><span>puntos en {formatSeason(rival.run.season)}, {plural(Math.min(at, rival.values.length - 1), "partido", "partidos")}</span></p>}
        {rival && <p className="ficha-chase-gap" aria-live="polite">
          <strong>{signed(gap)}</strong>
          <span>{gap === 0 ? "Los mismos puntos" : `${Math.abs(gap) === 1 ? "punto" : "puntos"} ${gap > 0 ? "más" : "menos"}`} que {rival.run.id === me ? `en ${formatSeason(rival.run.season)}` : nameOf(rival.run)} tras {plural(both, "partido", "partidos")}</span>
        </p>}
      </div>
      <div className="ficha-compare-pick">
        <label>Comparar con
          <select value={club} onChange={(e) => setClub(Number(e.target.value))}>
            {[...groups].map(([league, members]) => <optgroup key={league} label={league}>{members.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</optgroup>)}
          </select>
        </label>
        <div role="group" aria-label={`Temporadas de ${info.get(club)!.name}`}>
          {years.map((run) => <button key={run.season} type="button" aria-pressed={picked.includes(runKey(run))} onClick={() => toggle(runKey(run))}>{formatSeason(run.season)}</button>)}
          {!years.length && <span>No hay otras temporadas de este equipo.</span>}
        </div>
        <ul>
          {shown.map(({ key, run, values, color, team }) => (
            <li key={key} data-on={rival?.key === key} style={vars({ "--line": color })}>
              <button type="button" aria-pressed={rival?.key === key} onClick={() => setFocus(key)}><FootballTeamLogo id={run.id} name={team.name} size={22} />{nameOf(run)}<b>{upTo(values)}</b></button>
              <button type="button" aria-label={`Quitar ${nameOf(run)}`} onClick={() => toggle(key)}>×</button>
            </li>
          ))}
        </ul>
      </div>
      <Climb
        at={at} onAt={setAt} against={rival?.key} unit="Partidos" around={430}
        label={`Puntos de ${home.name} partido a partido en ${formatSeason(season)}: ${own[now]} en ${now} partidos. ${shown.map((one) => `${nameOf(one.run)}: ${one.values.at(-1)} en ${one.values.length - 1}`).join(". ")}`}
        lines={[
          { id: "me", label: pace === null ? formatSeason(season) : `Ritmo: ${pace}`, color: colour, values: own, goesTo: pace === null ? undefined : { at: full, value: pace } },
          ...shown.map((one) => ({ id: one.key, label: nameOf(one.run), color: one.color, values: one.values })),
        ]}
      />
      <p className="ficha-chase-note">Mueve el ratón por el gráfico para cambiar de partido.{pace !== null && ` La línea de puntos es el ritmo actual llevado a ${full} partidos: ${pace} puntos.`}</p>
      <details className="chart-data-table"><summary>Ver los valores en tabla</summary><div className="overflow-x-auto"><table>
        <caption className="sr-only">Puntos tras cada partido</caption>
        <thead><tr><th scope="col">Partido</th><th scope="col">{formatSeason(season)}</th>{shown.map((one) => <th key={one.key} scope="col">{nameOf(one.run)}</th>)}</tr></thead>
        <tbody>{Array.from({ length: Math.max(own.length, ...shown.map((one) => one.values.length)) - 1 }, (_, i) => i + 1).map((i) => (
          <tr key={i}><th scope="row">{i}</th><td>{own[i] ?? "—"}</td>{shown.map((one) => <td key={one.key}>{one.values[i] ?? "—"}</td>)}</tr>
        ))}</tbody>
      </table></div></details>
    </div>
  );
}
