import { describe, expect, it } from "vitest";
import { crossOf, FEWER, placesOf, scaleTicks, strengthsOf, teamEntries, type Entry } from "./league-cross";
import type { StandingRow } from "./standings";
import type { TeamObservation } from "./statistics";

const entry = (id: number, values: Record<string, number>): Entry => ({ id, name: `Club ${id}`, localId: id, values });
const four = [entry(1, { xg: 2, ga: 0.5 }), entry(2, { xg: 1, ga: 2 }), entry(3, { xg: 1.5, ga: 1 }), entry(4, { xg: 1.5, ga: 1.5 })];

describe("cruce de dos estadísticas", () => {
  it("pone primero a quien destaca en las dos, y en goles en contra destaca quien menos encaja", () => {
    expect(FEWER.has("ga")).toBe(true);
    const cross = crossOf(four, "xg", "ga")!;
    expect(cross.rows.map((r) => r.id)).toEqual([1, 3, 4, 2]);
    expect(cross.rows[0]).toMatchObject({ x: 2, y: 0.5, placeX: 1, placeY: 1 });
  });
  it("dice si van juntas y deja fuera a quien le falta un dato", () => {
    expect(crossOf(four, "xg", "ga")!.r).toBeCloseTo(-0.95, 2);
    expect(crossOf([...four, entry(5, { xg: 9 })], "xg", "ga")!.rows).toHaveLength(4);
    const flat = crossOf(four.map((t) => entry(t.id, { xg: 1, ga: t.values.ga })), "xg", "ga")!;
    expect(flat.r).toBe(0);
    expect(crossOf(four.slice(0, 2), "xg", "ga")).toBeNull();
  });
  it("comparte puesto en los empates", () => {
    expect([...placesOf(four, "xg")]).toEqual([[1, 1], [3, 2], [4, 2], [2, 4]]);
  });
  it("saca en qué destaca cada uno, de mejor a peor puesto", () => {
    expect(strengthsOf(four, 1, ["ga", "xg"], 3)).toEqual([{ key: "ga", place: 1, of: 4 }, { key: "xg", place: 1, of: 4 }]);
    expect(strengthsOf(four, 2, ["ga", "xg"], 3)).toEqual([]);
    const clean = four.map((t) => entry(t.id, { red: t.id === 1 ? 1 : 0 }));
    expect(strengthsOf(clean, 2, ["red"], 3)).toEqual([]);
  });
  it("reparte marcas redondas en la escala", () => {
    expect(scaleTicks(0.93, 2.41, 6)).toEqual([1, 1.25, 1.5, 1.75, 2, 2.25]);
    expect(scaleTicks(41, 68, 5)).toEqual([45, 50, 55, 60, 65]);
    expect(scaleTicks(3, 3, 5)).toEqual([3]);
  });
});

describe("valores de cada equipo", () => {
  const standing = (teamId: number, points: number) => ({ teamId, team: `Club ${teamId}`, points, won: 1, goalsFor: 4, goalsAgainst: 2, goalDifference: 2, played: 2 }) as StandingRow;
  const seen = (teamId: number, matchId: number, metrics: Record<string, number>, origin: TeamObservation["origin"] = "estimated"): TeamObservation => ({ teamId, matchId, metrics, origin, againstOrigin: origin });
  it("junta resultados y estadísticas del mismo club, por partido", () => {
    const teams = [{ id: 91, name: "Uno", localId: 1 }, { id: 92, name: "Dos", localId: 2 }];
    const [one] = teamEntries([standing(1, 6), standing(2, 0)], teams, [seen(91, 1, { shots: 10, xg: 1, xga: 1, duelsWon: 5, duelsAttempted: 10 }), seen(91, 2, { shots: 20, xg: 2, xga: 1, duelsWon: 3, duelsAttempted: 30 }), seen(92, 1, { shots: 5, xg: 1, xga: 1 })]);
    expect(one).toMatchObject({ id: 91, localId: 1 });
    expect(one.values).toMatchObject({ points: 3, gf: 2, shots: 15, xg: 1.5, duels: 20 });
  });
});
