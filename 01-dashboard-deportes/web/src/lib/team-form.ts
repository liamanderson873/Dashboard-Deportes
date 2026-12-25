import type { PlayerMatch } from "./player-analytics";

/** How a team arrives at a match: averages per finished match, and the points of its last five. */
export function teamForm(matches: PlayerMatch[], teamId: number) {
  const played = matches
    .filter((m) => m.status === "finished" && m.homeGoals !== null && m.awayGoals !== null && (m.homeId === teamId || m.awayId === teamId))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((m) => (m.homeId === teamId ? [m.homeGoals!, m.awayGoals!] : [m.awayGoals!, m.homeGoals!]))
    .map(([scored, conceded]) => ({ scored, conceded, points: scored > conceded ? 3 : scored === conceded ? 1 : 0 }));
  if (!played.length) return null;
  const sum = (key: "scored" | "conceded" | "points", rows = played) => rows.reduce((total, row) => total + row[key], 0);
  return {
    played: played.length,
    points: sum("points") / played.length,
    scored: sum("scored") / played.length,
    conceded: sum("conceded") / played.length,
    wins: played.filter((row) => row.points === 3).length,
    lastFive: sum("points", played.slice(-5)),
  };
}
