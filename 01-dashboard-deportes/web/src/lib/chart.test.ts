import { describe, expect, test } from "vitest";
import { spreadLabels } from "./chart";

describe("spreadLabels", () => {
  test("test_spread_labels_keeps_order_and_minimum_gap", () => {
    const out = spreadLabels(
      [
        { id: "a", y: 100 },
        { id: "b", y: 102 },
        { id: "c", y: 101 },
      ],
      12,
      0,
      200,
    );
    const ys = ["a", "c", "b"].map((id) => out.get(id) ?? NaN);
    expect(ys[1] - ys[0]).toBeGreaterThanOrEqual(12);
    expect(ys[2] - ys[1]).toBeGreaterThanOrEqual(12);
  });

  test("test_spread_labels_stays_inside_the_bounds", () => {
    const out = spreadLabels(
      [
        { id: "a", y: 195 },
        { id: "b", y: 199 },
        { id: "c", y: 200 },
      ],
      12,
      0,
      200,
    );
    for (const y of out.values()) {
      expect(y).toBeLessThanOrEqual(200);
      expect(y).toBeGreaterThanOrEqual(0);
    }
    expect(out.get("c")).toBe(200);
    expect(out.get("b")).toBe(188);
  });
});
