import type { Player } from "./player-analytics";
import world from "./world-dots.json";

/** Spanish name, longitude, latitude on the Mercator scale, and how the data provider may call it. */
type Country = [name: string, x: number, y: number, ...aliases: string[]];
const countries = world.countries as unknown as Country[];
const byName = new Map(countries.flatMap(([, , , ...aliases], i) => aliases.map((alias) => [alias, i] as const)));

export type Origin = {
  /** Place in the list of countries of the map. */
  id: number;
  name: string;
  x: number;
  y: number;
  players: Pick<Player, "id" | "name" | "teamIds">[];
};

/** Players by country, the most common first. Those without a known country are only counted. */
export function originsOf(players: Pick<Player, "id" | "name" | "teamIds" | "nationality">[]): { list: Origin[]; unknown: number } {
  const found = new Map<number, Origin>();
  let unknown = 0;
  for (const { id, name, teamIds, nationality } of players) {
    const at = byName.get(nationality ?? "");
    if (at === undefined) { unknown++; continue; }
    const [label, x, y] = countries[at];
    const origin = found.get(at) ?? { id: at, name: label, x, y, players: [] };
    origin.players.push({ id, name, teamIds });
    found.set(at, origin);
  }
  return { list: [...found.values()].sort((a, b) => b.players.length - a.players.length || a.name.localeCompare(b.name, "es")), unknown };
}

/** Rows are drawn closer together than columns, so the dots sit like bricks. */
const ROW = world.step * 0.866;
const spot = (row: number, column: number) => [world.left + ((row % 2) / 2 + column) * world.step, world.top - row * ROW] as const;

/** Every dot of land with its country. */
export function landDots(): { x: number; y: number; country: number }[] {
  return world.rows.flatMap((row, j) => {
    const dots = [];
    for (let i = 0; i < row.length; i += 3) for (let k = 0; k < row[i + 1]; k++) {
      const [x, y] = spot(j, row[i] + k);
      dots.push({ x, y, country: row[i + 2] });
    }
    return dots;
  });
}

/** Country of the dot nearest to a point of the map. */
export function countryAt(x: number, y: number): number | null {
  const j = Math.round((world.top - y) / ROW), row = world.rows[j];
  if (!row) return null;
  const column = Math.round((x - world.left) / world.step - (j % 2) / 2);
  for (let i = 0; i < row.length; i += 3) if (column >= row[i] && column < row[i] + row[i + 1]) return row[i + 2];
  return null;
}
export const countryName = (id: number) => countries[id][0];
