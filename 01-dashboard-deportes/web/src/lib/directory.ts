import { foldTableName } from "./fold-name";

/** A team or a player of either sport, as Explorar lists it. */
export type Listed = {
  kind: "team" | "player";
  name: string;
  /** Other names it answers to. */
  also: string;
  detail: string;
  href: string;
  sport: "football" | "nba";
  /** Team of the badge. */
  team: number | null;
  /** Time played, to put first whoever has played more. */
  weight: number;
};

/** Names with every word of the search. Teams first, then who starts by it, then who has played more. */
export function findNames(list: readonly Listed[], text: string, limit = 12): Listed[] {
  const words = foldTableName(text).split(/\s+/).filter(Boolean);
  if (words.join("").length < 2) return [];
  return list
    .flatMap((item) => {
      const name = ` ${foldTableName(`${item.name} ${item.also}`)}`;
      return words.every((word) => name.includes(word)) ? [{ item, starts: words.every((word) => name.includes(` ${word}`)) }] : [];
    })
    .sort((a, b) =>
      Number(b.item.kind === "team") - Number(a.item.kind === "team") || Number(b.starts) - Number(a.starts) ||
      b.item.weight - a.item.weight || a.item.name.localeCompare(b.item.name, "es"))
    .slice(0, limit)
    .map(({ item }) => item);
}
