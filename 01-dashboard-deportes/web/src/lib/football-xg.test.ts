import { expect, it } from "vitest";
import reference from "./football-xg-reference.json";
import { modelShotXg, shotXg } from "./football-xg";
import type { FootballShot } from "./football-events";

const shot: FootballShot = { key: "0", playerId: 1, x: 11, y: 50, home: true,
  minute: "45", outcome: "miss", ownGoal: false, xg: 0.79, estimated: false,
  body: "right-foot", situation: "penalty", gm: null, block: null };

it("matches sklearn predict_proba including imputation, unknown categories and mirrored coordinates", () => {
  for (const sample of reference) {
    expect(modelShotXg({ ...shot, ...sample, minute: sample.minute === null ? "—" : String(sample.minute) }))
      .toBeCloseTo(sample.expected, 12);
  }
});

it("never uses the observed outcome or provider xG as a model feature", () => {
  const expected = modelShotXg(shot);
  for (const outcome of ["goal", "save", "miss", "block", "post"])
    expect(modelShotXg({ ...shot, outcome, xg: null })).toBe(expected);
  expect(modelShotXg({ ...shot, minute: "45+3" })).toBe(expected);
  expect(shotXg(shot, "provider")).toBe(0.79);
  expect(shotXg(shot, "model")).toBe(expected);
});

it("keeps excluded or invalid shots unavailable, never substitutes provider data", () => {
  for (const change of [{ ownGoal: true }, { situation: "shootout" }, { outcome: "unknown" },
    { x: -1 }, { y: 101 }, { x: NaN }, { y: Infinity }])
    expect(shotXg({ ...shot, ...change }, "model")).toBeNull();
});
