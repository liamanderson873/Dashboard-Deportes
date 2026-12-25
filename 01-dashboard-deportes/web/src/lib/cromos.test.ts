import { expect, it } from "vitest";
import { cromosOf } from "./cromos";
import type { Aggregate } from "./player-analytics";

const row = (id: number, goals: number | null, minutes: number, teamIds = [7]) => ({ player: { id, name: `P${id}`, teamIds }, minutes, teamIds, totals: { goals } }) as unknown as Aggregate;
const teams = [{ id: 7, name: "Club", localId: 81 }];

it("orders by the figure and then by who needed fewer minutes, and drops those without one", () => {
  const list = cromosOf([row(1, 5, 900), row(2, 9, 1200), row(3, 5, 400), row(4, 0, 90), row(5, null, 90)], teams, new Map([[2, 10]]), "goals");
  expect(list.map((c) => c.id)).toEqual([2, 3, 1]);
  expect(list[0]).toMatchObject({ club: "Club", clubId: 81, number: 10, value: 9 });
  expect(list[1].number).toBeNull();
});

it("does not break when the player has no club", () => {
  expect(cromosOf([row(1, 2, 90, [])], teams, new Map(), "goals")[0]).toMatchObject({ club: "Sin equipo", clubId: null });
});
