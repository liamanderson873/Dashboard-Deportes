import { expect, it } from "vitest";
import { matchEvents } from "./timeline";

const name = (id: unknown) => `#${id}`;

it("orders the match events by the clock, added time included, with the score after each goal", () => {
  const events = matchEvents([
    { type: "goal", minute: 90, added_time: 2, player: "C", is_home: false },
    { type: "period", minute: 90 },
    { type: "goal", minute: 12, player: "A", assist: "B", is_home: true },
    { type: "card", minute: 45, added_time: 1, player: "D", card_type: "yellowRed", is_home: false },
    { type: "substitution", minute: 46, player_in: "E", player_out: "F", is_home: true },
  ], name);
  expect(events.map((e) => [e.minute, e.kind, e.home, e.player, e.score])).toEqual([
    ["12′", "goal", true, "A", "1-0"],
    ["45+1′", "second-yellow", false, "D", null],
    ["46′", "change", true, "E", null],
    ["90+2′", "goal", false, "C", "1-1"],
  ]);
  expect(events[0].detail).toBe("Asistencia de B");
  expect(events[2].detail).toBe("Sale F");
});

it("names players by id when the provider sends no name and leaves the side open when unknown", () => {
  const [event] = matchEvents([{ type: "card", minute: 5, player_id: 7, card_type: "red" }], name);
  expect(event).toMatchObject({ player: "#7", kind: "red", home: null });
});

it("stops keeping score when a goal has no side", () => {
  const events = matchEvents([
    { type: "goal", minute: 5, player: "A" },
    { type: "goal", minute: 9, player: "B", is_home: true },
  ], name);
  expect(events.map((e) => e.score)).toEqual([null, null]);
});
