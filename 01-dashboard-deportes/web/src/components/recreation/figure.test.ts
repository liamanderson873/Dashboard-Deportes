import { Vector3 } from "three";
import { expect, it } from "vitest";
import { createFigure, createShapes } from "./figure";
import { JOY, REGRET } from "./gestures";

it.each([1, -1] as const)("celebrates with the arms up and open, and regrets with the hands on the head (side %i)", (side) => {
  const figure = createFigure(createShapes(), { shirt: "#fff", trim: "#000", shorts: "#fff", socks: "#fff" }, side);
  const hands = () => {
    figure.stand();
    const [a, b] = figure.palms.map((palm) => palm.getWorldPosition(new Vector3())), head = figure.forehead.getWorldPosition(new Vector3());
    return { apart: Math.abs(a.x - b.x), above: Math.min(a.y, b.y) - head.y };
  };
  figure.bend(JOY);
  const joy = hands();
  expect(joy.above).toBeGreaterThan(0.2);
  // Wider than the shoulders, which are 0.38 apart.
  expect(joy.apart).toBeGreaterThan(0.6);
  figure.bend(REGRET);
  expect(hands().apart).toBeLessThan(0.45);
});
