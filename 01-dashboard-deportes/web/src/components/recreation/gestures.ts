import type { Key, Pose } from "./figure";

/** Upright and at ease. */
export const REST: Pose = { kThigh: 3, kKnee: 6, sThigh: -3, sKnee: 5, kWide: 9, sWide: 9, kArm: 4, sArm: 4, kElbow: 18, sElbow: 18 };

/** One stride every 2.7 m; the phase follows the ground covered so the feet do not slide. */
export function running(ground: number): Pose {
  const a = (ground / 2.7) * 2 * Math.PI, swing = Math.sin(a), pull = Math.cos(a);
  return {
    lean: 12, twist: swing * 9, turn: -swing * 6,
    kThigh: 12 + 40 * swing, kKnee: 16 + 82 * Math.max(0, pull) ** 1.2, kToe: 12 * pull,
    sThigh: 12 - 40 * swing, sKnee: 16 + 82 * Math.max(0, -pull) ** 1.2, sToe: -12 * pull,
    kArm: -34 * swing - 4, sArm: 34 * swing - 4, kElbow: 82, sElbow: 82, kWide: 11, sWide: 11,
  };
}

/** The strike with the foot. Zero is the moment it meets the ball. */
export const STRIKE: Key[] = [
  [-0.36, { lean: 6, turn: -8, twist: 8, kThigh: -14, kKnee: 58, sThigh: 40, sKnee: 34, sToe: -8, kArm: 22, kWide: 18, kElbow: 58, sArm: -18, sWide: 52, sElbow: 30, nod: 12 }],
  [-0.15, { lean: -6, turn: -24, twist: 18, side: -9, kThigh: -36, kOut: 14, kKnee: 104, kToe: 30, sThigh: 16, sKnee: 27, kArm: 26, kWide: 24, kElbow: 48, sArm: -34, sWide: 82, sElbow: 14, nod: 24 }],
  [0, { lean: 7, turn: 2, twist: -4, side: -12, kThigh: 24, kOut: 10, kKnee: 23, kToe: 42, sThigh: 2, sKnee: 21, kArm: -36, kWide: 26, kElbow: 34, sArm: 28, sWide: 66, sElbow: 22, nod: 26 }],
  [0.15, { lean: 12, turn: 20, twist: -18, side: -6, kThigh: 82, kOut: 2, kKnee: 9, kToe: 34, sThigh: -8, sKnee: 9, sToe: 14, kArm: -54, kWide: 24, kElbow: 26, sArm: 64, sWide: 30, sElbow: 30, nod: 4 }],
  [0.42, { lean: 9, turn: 22, twist: -10, kThigh: 46, kKnee: 42, kToe: 14, sThigh: -6, sKnee: 10, kArm: -20, kWide: 22, kElbow: 36, sArm: 34, sWide: 30, sElbow: 36 }],
  [0.85, REST],
];

/** The header: crouch, jump with the back arched, and snap. */
export const HEADER: Key[] = [
  [-0.62, { lean: 22, kThigh: 38, kKnee: 58, sThigh: 30, sKnee: 60, kArm: -38, sArm: -38, kWide: 14, sWide: 14, kElbow: 30, sElbow: 30, nod: -26 }],
  [-0.4, { lean: 8, kThigh: 14, kKnee: 24, sThigh: 34, sKnee: 58, kArm: 50, sArm: 52, kWide: 30, sWide: 30, kElbow: 62, sElbow: 62, nod: -22 }],
  [-0.14, { lean: -24, kThigh: -18, kKnee: 64, sThigh: -12, sKnee: 52, kToe: 30, sToe: 30, kArm: 42, sArm: 44, kWide: 52, sWide: 52, kElbow: 50, sElbow: 50, nod: -16 }],
  [0, { lean: 14, kThigh: 10, kKnee: 26, sThigh: 14, sKnee: 22, kToe: 28, sToe: 28, kArm: -14, sArm: -16, kWide: 46, sWide: 46, kElbow: 60, sElbow: 60, nod: 14 }],
  [0.2, { lean: 34, kThigh: 28, kKnee: 26, sThigh: 24, sKnee: 30, kArm: -34, sArm: -34, kWide: 38, sWide: 38, kElbow: 40, sElbow: 40, nod: 8 }],
  [0.42, { lean: 24, kThigh: 44, kKnee: 62, sThigh: 36, sKnee: 58, kArm: 14, sArm: 14, kWide: 34, sWide: 34, kElbow: 30, sElbow: 30 }],
  [0.85, REST],
];
/** Metres off the grass during the header. */
export const leap = (t: number) => Math.max(0, 0.44 * (1 - (t / 0.36) ** 2));

/** With the arms up, opening them is negative. */
export const JOY: Pose = { ...REST, lean: -8, kArm: 164, sArm: 166, kWide: -26, sWide: -26, kElbow: 8, sElbow: 8, nod: -14 };
export const REGRET: Pose = { ...REST, lean: 9, kArm: 148, sArm: 148, kWide: -4, sWide: -4, kElbow: 126, sElbow: 126, nod: 24 };

/* Goalkeeper */
export const READY: Pose = { lean: 24, kThigh: 40, sThigh: 40, kOut: 13, sOut: 13, kKnee: 52, sKnee: 52, kToe: -12, sToe: -12, kArm: 30, sArm: 30, kWide: 32, sWide: 32, kElbow: 48, sElbow: 48, nod: -12 };
/** Flat out: both hands beyond the head, the top knee drawn up. */
export const STRETCH: Pose = { lean: -7, kThigh: 6, kKnee: 20, sThigh: 46, sKnee: 72, kToe: 30, sToe: 24, kArm: 168, sArm: 172, kWide: 6, sWide: 4, kElbow: 8, sElbow: 6, nod: -8 };
export const CATCH_LOW: Pose = { lean: 62, kThigh: 84, sThigh: 62, kKnee: 112, sKnee: 100, kToe: -10, sToe: 20, kArm: 52, sArm: 52, kWide: -4, sWide: -4, kElbow: 22, sElbow: 22, nod: -10 };
export const CATCH_CHEST: Pose = { lean: 14, kThigh: 20, sThigh: 16, kKnee: 30, sKnee: 26, kArm: 58, sArm: 58, kWide: -6, sWide: -6, kElbow: 52, sElbow: 52, nod: 6 };
export const CATCH_HIGH: Pose = { lean: -4, kThigh: 4, sThigh: 24, kKnee: 14, sKnee: 44, kToe: 20, sToe: 20, kArm: 160, sArm: 160, kWide: 4, sWide: 4, kElbow: 14, sElbow: 14, nod: -22 };
export const BEATEN: Pose = { ...REST, lean: 12, kArm: 12, sArm: 12, kWide: 22, sWide: 22, nod: 14 };

/* Rivals in the way */
export const BLOCK: Pose = { lean: -12, side: -16, kThigh: 62, kOut: 18, kKnee: 14, kToe: -6, sThigh: 20, sKnee: 64, kArm: -40, sArm: -40, kWide: 20, sWide: 22, kElbow: 26, sElbow: 26, nod: 14 };
export const WALL: Pose = { kThigh: 4, sThigh: 4, kKnee: 8, sKnee: 8, kArm: 26, sArm: 26, kWide: -13, sWide: -13, kElbow: 22, sElbow: 22, nod: 4 };
