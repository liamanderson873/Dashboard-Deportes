import { aggregatePlayers, coverageOf, metricKeys, percentile, RANK_MINUTES, similarPlayers, type Aggregate, type PlayerData } from "./player-analytics";
import { sheetField } from "./player-sheet";

function pack(row: Aggregate) {
  return [row.minutes, row.matches, row.teamIds,
    metricKeys.flatMap(k => [row.totals[k], row.coveredMinutes[k], row.coveredMatches[k]])] as const;
}

export function forExplorer(data: PlayerData, includeFive = true, keepMatches = false): PlayerData {
  const summaries: NonNullable<PlayerData["summaries"]> = {};
  const season = aggregatePlayers(data.players, data.appearances);
  const transfers = season.filter(r => r.teamIds.length > 1);
  for (const period of ["season", "five"] as const) {
    if (period === "five" && !includeFive) continue;
    const rows = period === "season" ? season : aggregatePlayers(data.players, data.appearances, period);
    const packed: NonNullable<typeof summaries.season> = {};
    for (const row of rows) if (row.matches) packed[row.player.id] = [...pack(row)];
    // The last five matches for one club can precede all five recent appearances overall.
    for (const team of new Set(transfers.flatMap(r => r.teamIds))) {
      const players = transfers.filter(r => r.teamIds.includes(team)).map(r => r.player);
      for (const row of aggregatePlayers(players, data.appearances, period, team))
        packed[row.player.id + "/" + team] = [...pack(row)];
    }
    summaries[period] = packed;
  }
  return { ...data, summaries, coverage: coverageOf(data), appearances: [], matches: keepMatches ? data.matches : [] };
}

export function forProfile(data: PlayerData, id: number): PlayerData {
  const players = data.players.filter(p => p.id === id);
  const cohort = data.players.filter(p => p.position === players[0]?.position);
  const season = aggregatePlayers(cohort, data.appearances);
  const own = season.find(r => r.player.id === id);
  const peers = (period: "five" | "season") => {
    const rows = period === "season" ? season : aggregatePlayers(cohort, data.appearances, period);
    const target = rows.find(r => r.player.id === id);
    return target ? similarPlayers(target, rows, period === "five" ? 90 : 180) : [];
  };
  const appearances = data.appearances.filter(a => a.playerId === id);
  const games = new Set(appearances.map(a => a.matchId));
  return { ...data, coverage: coverageOf(data), players, appearances,
    matches: data.matches.filter(m => games.has(m.id)),
    peers: { season: peers("season"), five: peers("five") },
    field: sheetField(season, data.teams),
    ranks: own && Object.fromEntries(metricKeys.map(k => [k, percentile(own, season, k, RANK_MINUTES)])) as PlayerData["ranks"] };
}
