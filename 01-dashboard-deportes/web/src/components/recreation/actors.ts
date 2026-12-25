import * as THREE from "three";
import type { kitsFor } from "@/lib/cloth";
import { ballAt, type Play } from "@/lib/recreation";
import { vec } from "../landing/stadium/toolkit";
import { blend, createFigure, createShapes, poseAt, type Figure, type Pose } from "./figure";
import { BEATEN, BLOCK, CATCH_CHEST, CATCH_HIGH, CATCH_LOW, HEADER, JOY, leap, READY, REGRET, REST, running, STRETCH, STRIKE, WALL } from "./gestures";

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const ease = (from: number, to: number, v: number) => smoothstep(v, from, to);
/** Turn about the vertical that makes a figure face (x, z). */
const facing = (x: number, z: number) => Math.atan2(-x, -z);

/** What is played and what everybody wears. */
export type Cast = { play: Play; kits: ReturnType<typeof kitsFor> };

/** The keeper's part is the one worth watching twice: it goes by at under half speed. */
export const paceAt = ({ flight }: Play, t: number) => 1 - 0.62 * ease(flight * 0.35, flight * 0.6, t) * (1 - ease(flight + 0.12, flight + 0.4, t));

/** Whoever shoots, saves and gets in the way, each in their place at any moment of the shot. */
export function createActors(scene: THREE.Object3D) {
  const shapes = createShapes();
  let play: Play | null = null, shooter: Figure, keeper: Figure, blocker: Figure | null = null, wall: Figure[] = [];
  /** Feet of the shooter at the strike, so that the foot or the forehead meets the ball. */
  const mark = vec(0, 0, 0), heading = vec(0, 0, -1), aimed = vec(0, 0, -1), p = vec(0, 0, 0), q = vec(0, 0, 0);
  const everybody = () => [shooter, keeper, blocker, ...wall].filter((f): f is Figure => Boolean(f));

  const clear = () => {
    for (const figure of everybody()) {
      figure.root.traverse((part) => {
        if (!(part instanceof THREE.Mesh)) return;
        const material = part.material as THREE.MeshStandardMaterial;
        material.map?.dispose();
        material.dispose();
      });
      scene.remove(figure.root);
    }
    play = blocker = null;
    wall = [];
  };

  /* Shooter */
  const shooterPose = (t: number): Pose => {
    const { gesture, ending, flight, still, before } = play!;
    const keys = gesture === "head" ? HEADER : STRIKE, from = keys[0][0];
    let pose = t < from ? running(covered(t)) : poseAt(keys, t);
    if (t >= from && t < from + 0.12) pose = blend(running(covered(t)), pose, ease(from, from + 0.12, t));
    // A penalty starts from standing.
    if (still) pose = blend(REST, pose, ease(-before + 0.1, -before + 0.5, t));
    return blend(pose, ending === "goal" ? JOY : REGRET, ease(flight + 0.35, flight + 0.85, t));
  };
  /** Metres left to run: it slows down to plant the foot, and a set piece starts from standing. */
  const left = (t: number) => {
    const { gesture, still, before } = play!, s = Math.max(0, -t), k = 0.17, pace = gesture === "head" ? 3.6 : still ? 4 : 4.8;
    const all = (s: number) => pace * (s - k + k * Math.exp(-s / k));
    return still ? -Math.log(Math.exp(-4 * all(s)) + Math.exp(-4 * all(before * 0.8))) / 4 : all(s);
  };
  const covered = (t: number) => 6 - left(t);
  const placeShooter = (t: number) => {
    const { gesture } = play!, on = t > 0 ? (gesture === "head" ? 0.5 : 0.4) * (1 - Math.exp(-t / 0.25)) : 0;
    shooter.root.position.copy(mark).addScaledVector(heading, on - left(t));
    shooter.root.rotation.y = facing(...towards(t));
    shooter.bend(shooterPose(t));
    shooter.root.position.y = 0;
    shooter.stand(gesture === "head" ? leap(t) : 0);
  };
  /** Faces along the run and squares up to the goal as it strikes. */
  const towards = (t: number): [number, number] => {
    const k = ease(-0.4, 0.05, t) * 0.7;
    return [heading.x * (1 - k) + aimed.x * k, heading.z * (1 - k) + aimed.z * k];
  };

  /* Goalkeeper */
  const roll = new THREE.Quaternion(), Z = vec(0, 0, 1), Y = vec(0, 1, 0);
  const placeKeeper = (t: number) => {
    const { keeper: plan, start, flight } = play!, { from, reach, at, dive } = plan;
    const root = keeper.root, look = facing(start[0] - from[0], start[2] - from[2]);
    const moved = Math.min(0.17, at * 0.34), bounce = Math.abs(Math.sin(t * 7)) * 0.025 * (1 - ease(moved, moved + 0.1, t));
    root.quaternion.setFromAxisAngle(Y, look);
    root.position.set(from[0], 0, from[2]);
    if (!reach) {
      keeper.bend(blend(READY, BEATEN, ease(flight * 0.6, flight + 0.5, t)));
      return keeper.stand(bounce);
    }
    const k = ease(moved, at, t);
    if (!dive) {
      const caught = reach[1] < 0.75 ? CATCH_LOW : reach[1] < 1.6 ? CATCH_CHEST : CATCH_HIGH;
      keeper.bend(blend(READY, caught, k));
      root.position.x += (reach[0] - from[0]) * k;
      keeper.stand(bounce);
      if (caught === CATCH_HIGH) { const hang = clamp(1 - ((t - at) / 0.4) ** 2, 0, 1); root.position.y += Math.max(0, reach[1] - 2.2) * hang + 0.12 * hang; }
      return;
    }
    // Falls towards the ball: the lower it goes, the flatter the body.
    const to = Math.sign(reach[0] - from[0]), fall = ease(at, at + 0.38, t);
    const high = clamp((reach[1] - 0.2) / 2.1, 0, 1), flat = lerp(86, 44, high) * lerp(1, clamp(Math.abs(reach[0] - from[0]) / 1.3, 0.35, 1), high);
    const angle = THREE.MathUtils.degToRad(flat * k + (90 - flat) * fall) * to;
    keeper.bend(blend(READY, STRETCH, Math.min(1, k * 1.25)));
    root.quaternion.premultiply(roll.setFromAxisAngle(Z, -angle));
    keeper.stand(0);
    if (k <= 0) return;
    // The hands meet the ball: move the body by whatever they miss, more and more as it stretches.
    gloves(p);
    const lift = Math.max(0, reach[1] - p.y) * k * (1 - fall);
    root.position.x += (reach[0] - p.x) * k + to * 0.3 * fall;
    root.position.z += (reach[2] - p.z) * k;
    root.position.y += lift + Math.sin(Math.PI * clamp(k, 0, 1)) * 0.08;
    root.updateMatrixWorld(true);
  };
  const gloves = (to: THREE.Vector3) => keeper.palms[0].getWorldPosition(to).add(keeper.palms[1].getWorldPosition(q)).multiplyScalar(0.5);

  /* Rivals */
  const placeRivals = (t: number) => {
    const { flight, start } = play!;
    if (blocker) {
      const [x, , z] = play!.blocker!, k = ease(-0.15, flight * 0.9, t);
      const dx = start[0] - x, dz = start[2] - z, away = Math.hypot(dx, dz) || 1;
      blocker.root.rotation.y = facing(dx, dz);
      // Arrives from the goal side and gets the leg across.
      blocker.root.position.set(x - (dx / away) * (0.55 + 1.2 * (1 - k)), 0, z - (dz / away) * (0.55 + 1.2 * (1 - k)));
      blocker.bend(blend(blend(READY, BLOCK, k), REST, ease(flight + 0.4, flight + 1, t)));
      blocker.stand();
    }
    wall.forEach((man, i) => {
      const [x, , z] = play!.wall[i];
      man.root.position.set(x, 0, z);
      man.root.rotation.y = facing(start[0] - x, start[2] - z);
      man.bend(WALL);
      man.stand(Math.max(0, 0.34 * (1 - ((t - 0.34) / 0.3) ** 2)));
    });
  };

  return {
    clear,
    show({ play: next, kits }: Cast) {
      clear();
      play = next;
      shooter = createFigure(shapes, kits.shooter, next.side);
      const to = Math.sign((next.keeper.reach?.[0] ?? 0) - next.keeper.from[0]) || 1;
      // Seen from the shooter the keeper's right is on the left: the leading side is the one it falls to.
      keeper = createFigure(shapes, kits.keeper, to > 0 ? -1 : 1);
      blocker = next.blocker && createFigure(shapes, kits.rival, next.side);
      wall = next.wall.map(() => createFigure(shapes, kits.rival, 1));
      for (const figure of everybody()) scene.add(figure.root);
      heading.set(next.run[0], 0, next.run[1]);
      aimed.set(next.end[0] - next.start[0], 0, next.end[2] - next.start[2]).normalize();
      mark.set(0, 0, 0);
      placeShooter(0);
      (next.gesture === "head" ? shooter.forehead : shooter.toe).getWorldPosition(p);
      if (next.gesture === "head") p.addScaledVector(aimed, 0.2);
      mark.set(next.start[0] - p.x, 0, next.start[2] - p.z);
    },
    /** Everybody, and the ball, at that many seconds from the strike. */
    place(t: number, ball: THREE.Object3D) {
      placeShooter(t);
      placeKeeper(t);
      placeRivals(t);
      const { ending, flight, still, keeper: plan } = play!;
      ball.position.set(...ballAt(play!, t));
      if (ending === "save" && !plan.dive && t > flight) ball.position.lerp(gloves(p), ease(flight, flight + 0.15, t));
      if (t > 0) ball.rotation.set(-t * 24, t * 5, 0);
      else if (!still) ball.rotation.set(t * 16, 0, 0);
    },
    /** Over the shoulder of whoever shoots, on the side the kicking leg leaves free; then it follows the ball in. Returns the field of view. */
    behind(t: number, narrow: number, eye: THREE.Vector3, target: THREE.Vector3) {
      const { start, end, flight, side, gesture, ending } = play!, away = Math.hypot(start[0], start[2]), blocked = ending === "block";
      const back = vec(start[0] - end[0] * 0.5, 0, start[2] - Math.min(0, end[2])).normalize(), across = vec(back.z, 0, -back.x);
      const k = ease(0, flight, t), zoom = clamp((away - 11) * 0.7, 0, 10);
      const near = p.set(...start).setY(0).addScaledVector(back, 4.6 * narrow + left(t) * 0.8).addScaledVector(across, 1.9 * side).setY(1.75);
      const close = q.copy(back).multiplyScalar(Math.min(away + 4.4, 12.5 * narrow)).addScaledVector(across, 1.5 * side).setY(2.05);
      eye.lerpVectors(near, close, blocked ? 0 : k * (away > 13 ? 1 : 0.35));
      target.set(start[0] * 0.72, gesture === "head" ? 1.5 : 1.05, start[2] * 0.72).lerp(blocked ? q.set(end[0], 1, end[2]) : q.set(end[0] * 0.4, 1.05, 0), k);
      return 42 - zoom - (blocked ? 4 : 5 - zoom) * k;
    },
    /** Where everybody has their feet, for the shadows. */
    feet: () => everybody().map((figure) => figure.root.position),
  };
}
