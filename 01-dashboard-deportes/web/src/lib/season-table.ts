import type { Result } from "./standings";

export type SeasonResult = {
  home: number;
  away: number;
  hg: number;
  ag: number;
  date: string;
};
export type SeasonGame = {
  result: Result;
  opponent: number;
  gf: number;
  ga: number;
  home: boolean;
};
export type SeasonRow = {
  id: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
  games: SeasonGame[];
};
type Team = { id: number; name: string };

/** The table counting each team's first `k` matches. `results` must be in date order. */
export function tableAfter(
  teams: Team[],
  results: SeasonResult[],
  k: number,
  winPoints = 3,
): SeasonRow[] {
  const rows = new Map<number, SeasonRow>(
    teams.map((t) => [
      t.id,
      { id: t.id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0, games: [] },
    ]),
  );
  const add = (id: number, opponent: number, gf: number, ga: number, home: boolean) => {
    const row = rows.get(id);
    if (!row || row.played >= k) return;
    const result: Result = gf > ga ? "W" : gf === ga ? "D" : "L";
    row.played++;
    row.gf += gf;
    row.ga += ga;
    if (result === "W") row.won++;
    else if (result === "D") row.drawn++;
    else row.lost++;
    row.points += result === "W" ? winPoints : result === "D" ? 1 : 0;
    row.games.push({ result, opponent, gf, ga, home });
  };
  for (const r of results) {
    add(r.home, r.away, r.hg, r.ag, true);
    add(r.away, r.home, r.ag, r.hg, false);
  }
  const names = new Map(teams.map((t) => [t.id, t.name]));
  return [...rows.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.gf - b.ga - (a.gf - a.ga) ||
      b.gf - a.gf ||
      names.get(a.id)!.localeCompare(names.get(b.id)!, "es"),
  );
}

/** Points after 0, 1, 2… matches for every team. */
export function pointsSeries(
  teams: Team[],
  results: SeasonResult[],
  winPoints = 3,
): Map<number, number[]> {
  const table = tableAfter(teams, results, Infinity, winPoints);
  return new Map(
    table.map((row) => {
      let total = 0;
      const steps = row.games.map(
        (g) => (total += g.result === "W" ? winPoints : g.result === "D" ? 1 : 0),
      );
      return [row.id, [0, ...steps]];
    }),
  );
}

export type ChaseTeam = { id: number; name: string; short: string; points: number[]; places: number[] };

/** Points and place of every team after 1, 2, 3… matches, in today's order. */
export function seasonChase(teams: (Team & { short: string })[], results: SeasonResult[], winPoints = 3): ChaseTeam[] {
  const now = tableAfter(teams, results, Infinity, winPoints);
  const rounds = Math.max(0, ...now.map((row) => row.played));
  const tables = Array.from({ length: rounds }, (_, i) => new Map(tableAfter(teams, results, i + 1, winPoints).map((row, at) => [row.id, { place: at + 1, points: row.points }])));
  const info = new Map(teams.map((t) => [t.id, t]));
  return now.map(({ id }) => ({
    id, name: info.get(id)!.name, short: info.get(id)!.short,
    points: tables.map((table) => table.get(id)!.points), places: tables.map((table) => table.get(id)!.place),
  }));
}
