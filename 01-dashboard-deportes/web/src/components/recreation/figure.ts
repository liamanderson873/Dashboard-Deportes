import * as THREE from "three";
import type { FigureKit } from "@/lib/cloth";

/** Degrees at each joint. `k` is the kicking side and `s` the other; what is missing is 0. */
export type Pose = Partial<Record<
  "lean" | "turn" | "side" | "twist" | "nod" |
  "kThigh" | "kOut" | "kKnee" | "kToe" | "kArm" | "kWide" | "kElbow" |
  "sThigh" | "sOut" | "sKnee" | "sToe" | "sArm" | "sWide" | "sElbow", number>>;
export type Key = [time: number, pose: Pose];

const RAD = Math.PI / 180;

/** The pose at a moment, on a smooth curve through the keys so no joint stops dead between two. */
export function poseAt(keys: Key[], t: number): Pose {
  if (t <= keys[0][0]) return keys[0][1];
  const last = keys.length - 1;
  if (t >= keys[last][0]) return keys[last][1];
  let i = 0;
  while (t >= keys[i + 1][0]) i++;
  const [t1, a] = keys[i], [t2, b] = keys[i + 1], [t0, before] = keys[Math.max(0, i - 1)], [t3, next] = keys[Math.min(last, i + 2)];
  const span = t2 - t1, u = (t - t1) / span, pose: Pose = {};
  for (const joint of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Pose>) {
    const p = a[joint] ?? 0, q = b[joint] ?? 0;
    const slope1 = ((q - (before[joint] ?? 0)) / (t2 - t0)) * span, slope2 = (((next[joint] ?? 0) - p) / (t3 - t1)) * span;
    pose[joint] = p + u * (slope1 + u * (3 * (q - p) - 2 * slope1 - slope2 + u * (2 * (p - q) + slope1 + slope2)));
  }
  return pose;
}

export function blend(a: Pose, b: Pose, k: number): Pose {
  const pose: Pose = {};
  for (const joint of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Pose>) pose[joint] = (a[joint] ?? 0) * (1 - k) + (b[joint] ?? 0) * k;
  return pose;
}

type Ring = [y: number, rx: number, rz: number, z?: number];
/** Skin stretched over a column of ellipses, closed at both ends. */
function loft(rings: Ring[], around = 20) {
  const points: number[] = [], uv: number[] = [], index: number[] = [];
  const [top, bottom] = [rings[0], rings[rings.length - 1]];
  rings.forEach(([y, rx, rz, z = 0], j) => {
    for (let i = 0; i < around; i++) {
      const a = (i / around) * 2 * Math.PI;
      points.push(Math.sin(a) * rx, y, Math.cos(a) * rz + z);
      uv.push(0.5 + Math.sin(a) / 2, (y - bottom[0]) / (top[0] - bottom[0]));
      if (j) {
        const [u, v] = [(j - 1) * around, j * around], n = (i + 1) % around;
        index.push(u + i, v + i, v + n, u + i, v + n, u + n);
      }
    }
  });
  for (const [ring, first, up] of [[top, 0, 1], [bottom, (rings.length - 1) * around, 0]] as const) {
    const c = points.length / 3;
    points.push(0, ring[0] + (up ? 1 : -1) * Math.min(ring[1], ring[2]) * 0.25, ring[3] ?? 0);
    uv.push(0.5, up);
    for (let i = 0; i < around; i++) index.push(c, first + (up ? i : (i + 1) % around), first + (up ? (i + 1) % around : i));
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

const egg = (x: number, y: number, z: number, at: [number, number, number]) => new THREE.SphereGeometry(1, 20, 16).scale(x, y, z).translate(...at);

/** Every player is the same body, so the shapes are made once per scene. */
export function createShapes() {
  return {
    trunk: loft([[0.475, 0.062, 0.06], [0.452, 0.115, 0.082], [0.42, 0.168, 0.104], [0.36, 0.187, 0.122, -0.004], [0.26, 0.178, 0.124, -0.008], [0.12, 0.164, 0.114], [0, 0.178, 0.13], [-0.1, 0.19, 0.142], [-0.135, 0.186, 0.138]], 28),
    neck: loft([[0.62, 0.05, 0.053, -0.01], [0.52, 0.053, 0.056], [0.44, 0.06, 0.06]]),
    head: loft([[0.232, 0.045, 0.055], [0.212, 0.072, 0.086], [0.17, 0.09, 0.106], [0.11, 0.094, 0.11], [0.05, 0.084, 0.102, -0.004], [0.005, 0.066, 0.083, -0.014], [-0.022, 0.04, 0.05, -0.024]], 24),
    hips: loft([[0.08, 0.14, 0.1], [0.02, 0.158, 0.112], [-0.07, 0.17, 0.124], [-0.12, 0.09, 0.09]], 24),
    sleeve: loft([[0.05, 0.03, 0.035], [0.035, 0.06, 0.063], [-0.02, 0.07, 0.074], [-0.1, 0.066, 0.07], [-0.19, 0.068, 0.072]]),
    longSleeve: loft([[0.05, 0.03, 0.035], [0.035, 0.06, 0.063], [-0.02, 0.068, 0.072], [-0.14, 0.057, 0.06], [-0.3, 0.05, 0.052]]),
    upperArm: loft([[-0.12, 0.046, 0.05], [-0.2, 0.043, 0.047], [-0.3, 0.036, 0.04]]),
    forearm: loft([[0.03, 0.036, 0.038], [-0.05, 0.043, 0.044], [-0.13, 0.037, 0.038], [-0.25, 0.026, 0.028]]),
    hand: egg(0.026, 0.066, 0.042, [0, -0.305, -0.008]),
    glove: egg(0.042, 0.094, 0.068, [0, -0.315, -0.012]),
    shortLeg: loft([[0.06, 0.06, 0.07], [0.02, 0.092, 0.105], [-0.08, 0.098, 0.112], [-0.25, 0.1, 0.11]]),
    thigh: loft([[-0.1, 0.083, 0.092], [-0.24, 0.074, 0.083], [-0.36, 0.058, 0.066], [-0.45, 0.05, 0.056]]),
    knee: egg(0.052, 0.062, 0.058, [0, -0.005, -0.006]),
    shin: loft([[0.02, 0.048, 0.053], [-0.07, 0.055, 0.062, 0.012], [-0.15, 0.056, 0.064, 0.018], [-0.27, 0.044, 0.048, 0.01], [-0.39, 0.035, 0.04]]),
    boot: loft([[0.15, 0.03, 0.02, -0.02], [0.13, 0.043, 0.034, -0.012], [0.05, 0.05, 0.042, -0.006], [-0.05, 0.042, 0.05], [-0.09, 0.034, 0.04, 0.004]]).rotateX(-Math.PI / 2).translate(0, -0.035, 0.03),
  };
}
export type Shapes = ReturnType<typeof createShapes>;

/** Upright stripes in the second colour, for clubs that wear them. */
function cloth({ shirt, trim, stripes }: FigureKit) {
  if (!stripes) return null;
  const canvas = Object.assign(document.createElement("canvas"), { width: 256, height: 8 }), pen = canvas.getContext("2d")!;
  pen.fillStyle = shirt;
  pen.fillRect(0, 0, 256, 8);
  pen.fillStyle = trim;
  for (let i = 0; i < 4; i++) pen.fillRect(18 + i * 64, 0, 30, 8);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A jointed player, facing the goal (-z) with the feet on the grass at its origin. */
export function createFigure(shapes: Shapes, kit: FigureKit, side: 1 | -1) {
  const root = new THREE.Group(), pelvis = new THREE.Group(), spine = new THREE.Group(), skull = new THREE.Group();
  const stuff = (color: string, roughness = 0.82) => new THREE.MeshStandardMaterial({ color, roughness });
  const map = cloth(kit);
  const shirt = stuff(map ? "#ffffff" : kit.shirt), sleeve = stuff(kit.shirt), shorts = stuff(kit.shorts), socks = stuff(kit.socks), boots = stuff("#f4f6f3", 0.4), body = stuff("#7d868b", 0.55), gloves = stuff("#f4f6f3", 0.6);
  shirt.map = map;
  const put = (parent: THREE.Object3D, shape: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(shape, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  };
  const joint = (parent: THREE.Object3D, x: number, y: number, order: THREE.EulerOrder = "XYZ") => {
    const group = new THREE.Group();
    group.position.set(x, y, 0);
    group.rotation.order = order;
    parent.add(group);
    return group;
  };
  root.add(pelvis);
  pelvis.rotation.order = "YXZ";
  pelvis.position.y = 0.95;
  spine.position.y = 0.06;
  spine.rotation.order = "YXZ";
  skull.position.set(0, 0.585, -0.012);
  pelvis.add(spine);
  spine.add(skull);
  put(pelvis, shapes.hips, shorts);
  put(spine, shapes.trunk, shirt);
  put(spine, shapes.neck, body);
  put(skull, shapes.head, body);
  const limbs = ([side, -side] as const).map((s) => {
    const thigh = joint(pelvis, s * 0.09, -0.02), knee = joint(thigh, 0, -0.43), ankle = joint(knee, 0, -0.42);
    const arm = joint(spine, s * 0.188, 0.395, "ZXY"), elbow = joint(arm, 0, -0.29);
    put(thigh, shapes.shortLeg, shorts);
    put(thigh, shapes.thigh, body);
    put(knee, shapes.knee, body);
    put(knee, shapes.shin, socks);
    put(ankle, shapes.boot, boots);
    put(arm, kit.gloves ? shapes.longSleeve : shapes.sleeve, sleeve);
    if (!kit.gloves) put(arm, shapes.upperArm, body);
    put(elbow, shapes.forearm, kit.gloves ? sleeve : body);
    put(elbow, kit.gloves ? shapes.glove : shapes.hand, kit.gloves ? gloves : body);
    const palm = joint(elbow, 0, -0.33), sole = joint(ankle, 0, -0.08), toe = joint(ankle, 0, -0.04);
    toe.position.z = -0.1;
    return { s, thigh, knee, ankle, arm, elbow, palm, sole, toe };
  });
  const [k, o] = limbs, p = new THREE.Vector3();

  /** Bends every joint and returns how low the lowest foot is, so the caller can stand it on the grass. */
  const bend = (pose: Pose) => {
    const g = (joint: keyof Pose) => (pose[joint] ?? 0) * RAD;
    pelvis.position.y = 0.95;
    pelvis.rotation.set(-g("lean") * 0.45, g("turn") * side, 0);
    spine.rotation.set(-g("lean") * 0.55, g("twist") * side, -g("side") * side);
    skull.rotation.x = -g("nod");
    for (const [limb, n] of [[k, "k"], [o, "s"]] as const) {
      limb.thigh.rotation.set(g(`${n}Thigh`) + g("lean") * 0.45, 0, g(`${n}Out`) * limb.s);
      limb.knee.rotation.x = -g(`${n}Knee`);
      limb.ankle.rotation.x = -g(`${n}Toe`);
      limb.arm.rotation.set(g(`${n}Arm`), 0, g(`${n}Wide`) * limb.s);
      limb.elbow.rotation.x = g(`${n}Elbow`);
    }
  };
  /** Stands on the lowest foot, `up` metres above the grass. */
  const stand = (up = 0) => {
    root.updateMatrixWorld(true);
    const low = Math.min(...limbs.map(({ sole }) => sole.getWorldPosition(p).y));
    root.position.y += up - low;
    root.updateMatrixWorld(true);
  };
  return { root, bend, stand, toe: k.toe, forehead: skull, palms: limbs.map((l) => l.palm) };
}
export type Figure = ReturnType<typeof createFigure>;
