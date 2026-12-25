type Placed = { position: string | null };

const OUTFIELD = ["D", "M", "F"];

/** Goalkeeper first, then one line per number of the formation; by position when the numbers do not match the players. */
export function linesOf<T extends Placed>(players: T[], formation: string | null): T[][] {
  const sizes = (formation ?? "").split("-").map(Number);
  if (players.length === 11 && sizes.reduce((sum, n) => sum + n, 0) === 10) {
    let from = 1;
    return [players.slice(0, 1), ...sizes.map((n) => players.slice(from, (from += n)))];
  }
  return [
    ...["G", ...OUTFIELD].map((line) => players.filter((p) => p.position === line)),
    players.filter((p) => p.position === null || !["G", ...OUTFIELD].includes(p.position)),
  ].filter((line) => line.length);
}

export type Lined = { formation: string; ids: number[] };
export type Shape = { formation: string; matches: number; lines: { id: number; starts: number }[][] };

/** The formations a team has started with, most used first. Each place goes to whoever filled it most. */
export function usualShapes(lineups: Lined[]): Shape[] {
  const groups = new Map<string, number[][]>();
  for (const { formation, ids } of lineups) {
    const sizes = formation.split("-").map(Number);
    if (ids.length !== 11 || sizes.reduce((sum, n) => sum + n, 0) !== 10) continue;
    groups.set(formation, [...(groups.get(formation) ?? []), ids]);
  }
  return [...groups].sort((a, b) => b[1].length - a[1].length).map(([formation, elevens]) => {
    const starts = new Map<number, number>(), filled = new Map<string, { id: number; place: number; times: number }>();
    for (const ids of elevens) ids.forEach((id, place) => {
      starts.set(id, (starts.get(id) ?? 0) + 1);
      const key = `${id}:${place}`;
      filled.set(key, { id, place, times: (filled.get(key)?.times ?? 0) + 1 });
    });
    const eleven: { id: number; position: null; starts: number }[] = [], used = new Set<number>();
    const put = (place: number, id: number) => { eleven[place] = { id, position: null, starts: starts.get(id)! }; used.add(id); };
    for (const { id, place } of [...filled.values()].sort((a, b) => b.times - a.times || starts.get(b.id)! - starts.get(a.id)!))
      if (!eleven[place] && !used.has(id)) put(place, id);
    // Everyone who filled a place already has another one: the most regular of the rest takes it.
    const rest = [...starts].sort((a, b) => b[1] - a[1]).map(([id]) => id);
    for (let place = 0; place < 11; place++) if (!eleven[place]) put(place, rest.find((id) => !used.has(id))!);
    return { formation, matches: elevens.length, lines: linesOf(eleven, formation).map((line) => line.map(({ id, starts }) => ({ id, starts }))) };
  });
}
