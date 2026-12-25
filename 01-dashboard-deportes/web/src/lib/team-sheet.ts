import { placesOf, teamEntries, type Entry } from "./league-cross";
import type { PlayerTeam } from "./player-analytics";
import { TEAM_RATIOS, type TeamObservation } from "./statistics";
import { teamBalances } from "./team-balance";

/** What is told of a club, by aspect of the game. */
export const ASPECTS = [
  { id: "ataque", label: "Ataque", keys: ["xg", "shots", "target", "bigChances", "shotsInside", "boxTouches", "corners"] },
  { id: "balon", label: "Con el balón", keys: ["possession", "accuracy", "completed", "finalThirdEntries", "longBalls", "crosses", "dribbles"] },
  { id: "defensa", label: "Defensa", keys: ["xga", "recoveries", "interceptions", "tackles", "duels", "clearances", "saves"] },
  { id: "disciplina", label: "Disciplina", keys: ["fouls", "yellow", "red", "offsides", "dispossessed"] },
] as const;
const KEYS: readonly string[] = ASPECTS.flatMap((a) => a.keys);

export type Where = "all" | "home" | "away";
export type SheetGame = { id: number; rival: number; home: boolean; own: Record<string, number>; theirs: Record<string, number> };
export type TeamSheet = { values: Record<Where, Entry[]>; games: SheetGame[]; origin: "provider" | "estimated" };

const round = (v: number) => Math.round(v * 100) / 100;
const chosen = (value: (key: string) => number | null | undefined) =>
  Object.fromEntries(KEYS.flatMap((key) => { const v = value(key); return v == null ? [] : [[key, round(v)]]; }));

/** The whole league per match, at home and away, and every match of one club with what its rival did. */
export function teamSheet(teams: PlayerTeam[], observations: TeamObservation[], me: number): TeamSheet | null {
  const mine = observations.filter((o) => o.teamId === me);
  if (!mine.length) return null;
  const origin = teamBalances(observations)[0]?.origin ?? "provider";
  const of = (list: TeamObservation[]) => teamEntries([], teams, list).map((t) => ({ ...t, values: chosen((key) => t.values[key]) }));
  const match = (o: TeamObservation) => chosen((key) => {
    if (key === "xg" || key === "xga") return (key === "xg" ? o.origin : o.againstOrigin) === origin ? o.metrics[key] : null;
    const ratio = TEAM_RATIOS[key];
    if (!ratio) return o.metrics[key];
    const done = o.metrics[ratio[0]], tries = o.metrics[ratio[1]];
    return done != null && tries ? (100 * done) / tries : null;
  });
  return {
    origin,
    values: { all: of(observations), home: of(observations.filter((o) => o.home)), away: of(observations.filter((o) => o.home === false)) },
    games: mine.flatMap((o) => {
      const rival = observations.find((r) => r.matchId === o.matchId && r.teamId !== me);
      return rival ? [{ id: o.matchId, rival: rival.teamId, home: o.home === true, own: match(o), theirs: match(rival) }] : [];
    }),
  };
}

export type Extreme = { key: string; place: number; of: number };
/** Where somebody is among the first and among the last. Places shared by several are left out. */
export function extremesOf(entries: readonly Entry[], id: number, count: number, keys = KEYS): { best: Extreme[]; worst: Extreme[] } {
  const all = keys.flatMap((key) => {
    const places = placesOf(entries, key), place = places.get(id);
    return place === undefined || [...places.values()].filter((p) => p === place).length > 1 ? [] : [{ key, place, of: places.size }];
  });
  const half = (e: Extreme) => (e.place - 1) / Math.max(1, e.of - 1);
  return {
    best: all.filter((e) => half(e) < 0.3).sort((a, b) => a.place - b.place).slice(0, count),
    worst: all.filter((e) => half(e) > 0.7).sort((a, b) => b.place - a.place).slice(0, count),
  };
}
