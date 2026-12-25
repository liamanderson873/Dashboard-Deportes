import * as THREE from "three";
import { clubColor, onDark } from "@/lib/club-colors";
import { roundRows, type RoundMatch, type RoundTeam } from "@/lib/round";

const LONG = 105, WIDE = 68, GAP_X = 18, GAP_Z = 46, NARROW = 700, FLIGHT = 1100;
const DARK = new THREE.Color("#10261a"), GOLD = new THREE.Color("#ffd35a"), WHITE = new THREE.Color("#ffffff");
/** A column passes its height a little and comes back. */
const outBack = (v: number) => { const x = Math.min(1, Math.max(0, v)) - 1; return 1 + 2.2 * x ** 3 + 1.2 * x ** 2; };
const colourOf = (team: RoundTeam) => onDark(clubColor("football", { id: team.localId, name: team.name }) ?? "#8fa39a");

export type Spot = { x: number; y: number };
export type Placed = {
  /** Where the board of each match goes, in pixels of the host. */
  boards: Spot[];
  /** Top of the column of each shot of the match that is seen from inside, once the camera has stopped. */
  tops: Spot[] | null;
};
/** Where the camera is and what it looks at: metres on the table, radians, and pixels the picture is moved. */
type Pose = { x: number; z: number; far: number; tilt: number; turn: number; dx: number; dy: number };
type Room = { left: number; right: number; top: number; bottom: number };
export type RoundScene = {
  setMatches: (matches: RoundMatch[]) => void;
  /** Flies into one match, or back to the whole table with null. */
  focus: (match: number | null) => void;
  /** Draws the round at that minute; `lit` says how fresh the last goal of each pitch is, from 0 to 1. */
  at: (minute: number, lit: number[]) => void;
  dispose: () => void;
};

/** One pitch seen from above: mown bands and chalk lines. */
async function grass(sharpness: number) {
  const turf = new Image();
  turf.src = "/immersive/turf.jpg";
  await turf.decode();
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!, k = 8, pad = 4;
  canvas.width = (LONG + pad * 2) * k;
  canvas.height = (WIDE + pad * 2) * k;
  g.fillStyle = g.createPattern(turf, "repeat")!;
  g.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = i % 2 ? "#0b2c1688" : "#1e52299a";
    g.fillRect((i * canvas.width) / 14, 0, canvas.width / 14 + 1, canvas.height);
  }
  g.setTransform(k, 0, 0, k, pad * k, pad * k);
  g.strokeStyle = "#f4f7f0d9";
  g.lineWidth = 0.42;
  g.strokeRect(0, 0, LONG, WIDE);
  g.beginPath();
  g.moveTo(LONG / 2, 0);
  g.lineTo(LONG / 2, WIDE);
  g.moveTo(LONG / 2 + 9.15, WIDE / 2);
  g.arc(LONG / 2, WIDE / 2, 9.15, 0, 7);
  for (const [x, d] of [[0, 1], [LONG, -1]]) {
    g.rect(x, WIDE / 2 - 20.16, d * 16.5, 40.32);
    g.rect(x, WIDE / 2 - 9.16, d * 5.5, 18.32);
  }
  g.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = sharpness;
  return texture;
}

/** Every pitch of a matchday on one table, with a column of light per shot. Throws when the browser has no WebGL. */
export async function createRoundScene(host: HTMLElement, { motion, onPlace }: {
  motion: boolean;
  onPlace: (placed: Placed) => void;
}): Promise<RoundScene> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const turf = await grass(renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 10, 3000);
  const pitch = new THREE.PlaneGeometry(LONG + 8, WIDE + 8).rotateX(-Math.PI / 2), rim = new THREE.PlaneGeometry(LONG + 13, WIDE + 13).rotateX(-Math.PI / 2);
  const post = new THREE.BoxGeometry(2.4, 1, 2.4).translate(0, 0.5, 0), hoop = new THREE.RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2);
  const ground = new THREE.MeshBasicMaterial({ map: turf });
  const light = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.93 }), gold = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.8 });

  let matches: RoundMatch[] = [], rows: number[] = [], minute = 0, lit: number[] = [], frame = 0;
  let inside: number | null = null, pose: Pose | null = null, flight = 0;
  let edges: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [], bars: THREE.InstancedMesh | null = null, rings: THREE.InstancedMesh | null = null;
  let seats: [x: number, z: number][] = [], shots: { match: number; time: number; goal: boolean; high: number; x: number; z: number; colour: THREE.Color }[] = [];

  const clear = () => {
    for (const edge of edges) edge.material.dispose();
    bars?.dispose();
    rings?.dispose();
    scene.clear();
  };
  const build = () => {
    clear();
    rows = roundRows(matches.length, host.clientWidth, host.clientHeight);
    seats = rows.flatMap((many, r) => Array.from({ length: many }, (_, i): [number, number] => [(i - (many - 1) / 2) * (LONG + GAP_X), (r - (rows.length - 1) / 2) * (WIDE + GAP_Z)]));
    edges = seats.map(([x, z]) => {
      const edge = new THREE.Mesh(rim, new THREE.MeshBasicMaterial({ color: DARK })), field = new THREE.Mesh(pitch, ground);
      edge.position.set(x, -0.6, z);
      field.position.set(x, 0, z);
      scene.add(edge, field);
      return edge;
    });
    shots = matches.flatMap((match, i) => {
      const [home, away] = [new THREE.Color(colourOf(match.home)), new THREE.Color(colourOf(match.away))];
      return match.shots.map((s) => ({
        match: i, time: s.time, goal: s.goal, high: 5 + (s.xg ?? 0.05) * 52, colour: s.goal ? GOLD : s.home ? home : away,
        x: seats[i][0] + (s.x / 100 - 0.5) * LONG, z: seats[i][1] + (s.y / 100 - 0.5) * WIDE,
      }));
    });
    bars = new THREE.InstancedMesh(post, light, shots.length);
    rings = new THREE.InstancedMesh(hoop, gold, shots.length);
    bars.frustumCulled = rings.frustumCulled = false;
    scene.add(bars, rings);
    place();
  };
  const aim = (to: Pose) => {
    const { clientWidth: width, clientHeight: height } = host, flat = Math.cos(to.tilt) * to.far;
    pose = to;
    camera.position.set(to.x + Math.sin(to.turn) * flat, Math.sin(to.tilt) * to.far, to.z + Math.cos(to.turn) * flat);
    camera.lookAt(to.x, 0, to.z);
    camera.setViewOffset(width, height, to.dx, to.dy, width, height);
    camera.updateMatrixWorld();
  };
  const seen = (x: number, y: number, z: number): Spot => {
    const p = new THREE.Vector3(x, y, z).project(camera);
    return { x: ((p.x + 1) / 2) * host.clientWidth, y: ((1 - p.y) / 2) * host.clientHeight };
  };
  /** The nearest place from which all those points fit in the room. */
  const fitted = (points: [x: number, y: number, z: number][], room: Room, [x, z]: [number, number], tilt: number, turn: number): Pose => {
    const width = host.clientWidth - room.left - room.right, height = host.clientHeight - room.top - room.bottom;
    let far = 700, dx = 0, dy = 0;
    // Seven steps are plenty: each one leaves the error of the last at a fraction.
    for (let step = 0; step < 7; step++) {
      aim({ x, z, far, tilt, turn, dx: 0, dy: 0 });
      const spots = points.map((p) => seen(...p)), xs = spots.map((p) => p.x), ys = spots.map((p) => p.y);
      const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      far *= Math.max((right - left) / width, (bottom - top) / height);
      dx = (left + right) / 2 - room.left - width / 2;
      dy = (top + bottom) / 2 - room.top - height / 2;
    }
    return { x, z, far, tilt, turn, dx, dy };
  };
  const corners = ([x, z]: [number, number], high = 0): [number, number, number][] => [-1, 1].flatMap((a) => [-1, 1].map((b): [number, number, number] => [x + a * (LONG / 2 + 7), b < 0 ? high : 0, z + b * (WIDE / 2 + 7)]));
  /** The whole table with room for its boards, or one pitch with room for its panel. */
  const target = (): Pose => {
    const small = host.clientWidth < NARROW;
    if (inside === null) return fitted(seats.flatMap((seat) => corners(seat)), { left: 12, right: 12, top: small ? 49 : 57, bottom: 13 }, [0, 0], small ? 1 : 0.72, 0);
    const seat = seats[inside];
    // On a phone the pitch is seen along: it is as tall as the screen that way.
    if (small) return fitted(corners(seat), { left: 14, right: 14, top: 62, bottom: 12 }, seat, 0.95, Math.PI / 2);
    return fitted(corners(seat, 26), { left: 20, right: host.clientWidth > 900 ? 348 : 20, top: 64, bottom: 14 }, seat, 0.62, 0);
  };
  const tell = (still: boolean) => {
    onPlace({
      boards: seats.map(([x, z]) => seen(x, 0, z - WIDE / 2 - 7)),
      tops: still && inside !== null ? shots.filter((s) => s.match === inside).map((s) => seen(s.x, s.high, s.z)) : null,
    });
  };
  const place = (fly = false) => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height || !matches.length) return;
    cancelAnimationFrame(flight);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    const from = pose, to = target();
    if (!fly || !motion || !from) { aim(to); draw(); tell(true); return; }
    const began = performance.now(), between = (a: number, b: number, k: number) => a + (b - a) * k;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - began) / FLIGHT)), k = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      aim({
        // Halfway it rises a little, so the pitches in between are flown over.
        far: from.far * (to.far / from.far) ** k * (1 + Math.sin(Math.PI * k) * 0.12),
        x: between(from.x, to.x, k), z: between(from.z, to.z, k), tilt: between(from.tilt, to.tilt, k), turn: between(from.turn, to.turn, k), dx: between(from.dx, to.dx, k), dy: between(from.dy, to.dy, k),
      });
      draw();
      tell(t === 1);
      if (t < 1) flight = requestAnimationFrame(tick);
    };
    flight = requestAnimationFrame(tick);
  };

  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  const draw = () => {
    if (!bars || !rings) return;
    shots.forEach(({ time, goal, high, x, z, colour }, i) => {
      const age = minute - time, thick = goal ? 1.5 : 1;
      dummy.position.set(x, 0.1, z);
      if (age < 0) dummy.scale.setScalar(0.0001);
      else dummy.scale.set(thick, Math.max(0.01, high * (motion ? outBack(age / 1.4) : 1)), thick);
      dummy.updateMatrix();
      bars!.setMatrixAt(i, dummy.matrix);
      // The newest ones shine; the old ones stay, quieter.
      bars!.setColorAt(i, goal ? colour : age < 3 ? tint.copy(colour).lerp(WHITE, 0.55 * (1 - age / 3)) : tint.copy(colour).lerp(DARK, Math.min(0.16, (age - 3) / 90)));
      const burst = goal && age >= 0 && age < 4 ? age / 4 : 0;
      dummy.position.y = 0.3;
      dummy.scale.setScalar(burst ? 3 + Math.sqrt(burst) * 30 : 0.0001);
      dummy.updateMatrix();
      rings!.setMatrixAt(i, dummy.matrix);
    });
    bars.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = true;
    if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
    edges.forEach((edge, i) => edge.material.color.copy(DARK).lerp(GOLD, lit[i] ?? 0));
    renderer.render(scene, camera);
  };

  // Another size may ask for another table.
  const fit = () => { if (roundRows(matches.length, host.clientWidth, host.clientHeight).join() === rows.join()) place(); else build(); };
  host.append(renderer.domElement);
  const resize = new ResizeObserver(fit);
  resize.observe(host);

  return {
    setMatches(next) { matches = next; inside = null; build(); },
    focus(match) { if (match === inside) return; inside = match; place(true); },
    at(to, fresh) {
      minute = to;
      lit = fresh;
      frame ||= requestAnimationFrame(() => { frame = 0; draw(); });
    },
    dispose() {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(flight);
      resize.disconnect();
      clear();
      for (const thing of [pitch, rim, post, hoop, ground, light, gold, turf, renderer]) thing.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
