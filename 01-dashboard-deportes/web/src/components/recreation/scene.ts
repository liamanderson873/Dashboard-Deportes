import * as THREE from "three";
import { ballAt, type Play } from "@/lib/recreation";
import { createBall } from "../landing/stadium/ball";
import { createBlades, createGoal, createTrail, createTurf } from "../landing/stadium/pitch";
import { createStands } from "../landing/stadium/stands";
import { createKit, vec } from "../landing/stadium/toolkit";
import { createActors, paceAt, type Cast } from "./actors";

export type CameraName = "tirador" | "portero" | "lateral";
export type RecreationScene = {
  show: (play: Play, kits: Cast["kits"]) => void;
  play: () => void;
  /** Stops at a moment, from 0 (the run-up) to 1. */
  seek: (at: number) => void;
  look: (camera: CameraName) => void;
  dispose: () => void;
};

const { clamp, smoothstep } = THREE.MathUtils;
const ease = (from: number, to: number, v: number) => smoothstep(v, from, to);

/** The shot played again with jointed figures. Throws when the browser has no WebGL. */
export async function createRecreation(host: HTMLElement, { motion, small, hoarding, onTime }: { motion: boolean; small: boolean; hoarding: string; onTime?: (at: number) => void }): Promise<RecreationScene> {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-saira") || "sans-serif";
  const photo = await new THREE.TextureLoader().loadAsync("/immersive/turf-detail.jpg");

  const kit = createKit(true, font, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0a1713");
  scene.fog = new THREE.Fog("#0a1713", 40, 105);
  scene.add(new THREE.HemisphereLight("#dcebe2", "#2b4a35", 1.55));
  const lamps = [[-16, 24, 20, 2], [18, 26, 10, 1.5], [0, 20, -22, 1.1]].map(([x, y, z, power], i) => {
    const light = new THREE.DirectionalLight("#fff6e4", power);
    light.position.set(x, y, z);
    if (i < 2) {
      light.castShadow = true;
      light.shadow.mapSize.setScalar(small ? 1024 : 2048);
      light.shadow.bias = -0.0005;
      light.shadow.normalBias = 0.02;
      light.shadow.radius = 3;
    }
    scene.add(light, light.target);
    return { light, from: vec(x, y, z) };
  });
  const time = { value: 0 }, day = { value: 0.35 }, party = { value: 0 };
  const turf = createTurf(kit, photo), blades = createBlades(kit, time, day), goal = createGoal(), ball = createBall(kit), trail = createTrail();
  ball.scale.setScalar(0.78);
  scene.add(turf, blades, goal.group, ball, trail.mesh, createStands(kit, time, party, hoarding).group);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 220);
  const actors = createActors(scene);
  let play: Play | null = null;
  const p = vec(0, 0, 0), q = vec(0, 0, 0);

  /* Ball */
  const at = (t: number) => vec(...ballAt(play!, t));
  const placeBall = (t: number) => {
    const { flight, ending, end } = play!;
    actors.place(t, ball);
    trail.mesh.visible = t > 0.01;
    trail.follow((k) => at(k * flight), clamp(t / flight, 0, 1) * 0.999);
    trail.material.opacity = 1 - ease(flight + 0.7, flight + 1.5, t) * 0.55;
    const hit = t - flight - 0.06;
    goal.swell(p.set(end[0], end[1], 0), ending === "goal" && hit > 0 ? 0.62 * Math.exp(-hit * 2.4) * (0.72 + 0.28 * Math.cos(hit * 17)) : 0);
    party.value = ending === "goal" ? ease(flight + 0.1, flight + 0.5, t) : 0;
  };

  /* Camera */
  let view: CameraName = "tirador", swing = 0, tilt = 0, glide = 1;
  const eye = vec(0, 0, 0), target = vec(0, 0, 0), wantedEye = vec(0, 0, 0), wanted = vec(0, 0, 0);
  let fov = 36;
  const aim = (t: number) => {
    const { start, end, flight, ending } = play!, narrow = camera.aspect < 1.25 ? 1.25 : 1;
    const back = vec(start[0] - end[0] * 0.5, 0, start[2] - Math.min(0, end[2])).normalize(), across = vec(back.z, 0, -back.x);
    const k = ease(0, flight, t), away = Math.hypot(start[0], start[2]), blocked = ending === "block";
    const zoom = clamp((away - 11) * 0.7, 0, 10);
    if (view === "tirador") fov = actors.behind(t, narrow, wantedEye, wanted);
    else if (view === "portero") {
      // Watches the strike from afar and opens up as the ball comes.
      wantedEye.set(clamp(end[0], -4, 4) * 0.35 - Math.sign(start[0] || 1) * 1.2, 1.95, -4.6 * narrow);
      wanted.set(start[0] * 0.8, 1.05, start[2] * 0.8).lerp(q.set(clamp(end[0], -5, 5) * 0.6, 1, 1.5), blocked ? k * 0.3 : k * 0.85);
      fov = 40 - zoom * 1.6 + (blocked ? 0 : 6 + zoom * 1.6) * k;
    } else {
      // Runs along the touchline with the ball.
      const from = start[0] > 0 ? 1 : -1;
      wanted.set(start[0], 1.05, start[2]).lerp(q.set(end[0], 1.05, Math.max(0.5, end[2])), k);
      wantedEye.copy(wanted).addScaledVector(q.copy(across).multiplyScalar(Math.sign(across.x || 1) * from), 7.4 * narrow).addScaledVector(back, 1.6).setY(2);
      fov = 42;
    }
    // Dragging walks around what is being looked at.
    if (swing || tilt) {
      p.subVectors(wantedEye, wanted);
      const r = p.length(), a = Math.atan2(p.x, p.z) + swing, e = clamp(Math.asin(p.y / r) + tilt, 0.03, 1.35);
      wantedEye.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(r).add(wanted);
    }
    wantedEye.y = Math.max(0.35, wantedEye.y);
    eye.lerp(wantedEye, glide);
    target.lerp(wanted, glide);
    camera.position.copy(eye);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
  };

  const draw = (t: number) => {
    if (!play) return;
    time.value = t + 20;
    placeBall(t);
    aim(t);
    renderer.render(scene, camera);
    onTime?.((t + play.before) / (play.before + finish()));
  };

  let clock = 0, frame = 0, last = 0, idle = 0, held = false;
  const finish = () => play!.flight + play!.after;
  const loop = (now: number) => {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    if (!held) clock = Math.min(finish(), clock + dt * paceAt(play!, clock));
    glide = 1 - Math.exp(-dt * 7);
    draw(clock);
    idle = held || clock >= finish() ? idle + dt : 0;
    frame = idle > 0.8 ? 0 : requestAnimationFrame(loop);
  };
  const wake = () => { idle = 0; if (!frame && play) { last = 0; frame = requestAnimationFrame(loop); } };
  const jump = (t: number) => { clock = t; glide = 1; draw(t); };

  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    jump(clock);
  });
  resize.observe(host);
  const canvas = renderer.domElement;
  canvas.style.touchAction = "pan-y";
  const drag = (e: PointerEvent) => {
    if (!e.buttons) return;
    swing -= e.movementX * 0.006;
    tilt = clamp(tilt + e.movementY * 0.004, -0.5, 1.1);
    if (motion) wake(); else jump(clock);
  };
  const grab = (e: PointerEvent) => canvas.setPointerCapture(e.pointerId);
  canvas.addEventListener("pointerdown", grab);
  canvas.addEventListener("pointermove", drag);
  host.append(canvas);

  return {
    show(next, kits) {
      play = next;
      actors.show({ play, kits });
      blades.position.set(next.start[0], 0, next.start[2] - 1);
      for (const { light, from } of lamps) {
        const reach = Math.max(11, next.start[2] * 0.62 + 5);
        light.target.position.set(next.start[0] * 0.5, 0, next.start[2] * 0.45);
        light.position.copy(light.target.position).add(from);
        Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 70 });
        light.shadow.camera.updateProjectionMatrix();
      }
      swing = tilt = 0;
      jump(motion ? -next.before : next.flight);
    },
    play() {
      if (!play || !motion) return;
      held = false;
      clock = -play.before;
      glide = 1;
      wake();
    },
    seek(at) {
      if (!play) return;
      held = true;
      jump(at * (play.before + finish()) - play.before);
    },
    look(next) { view = next; swing = tilt = 0; if (motion) wake(); else jump(clock); },
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      scene.traverse((part) => {
        if (!(part instanceof THREE.Mesh || part instanceof THREE.LineSegments || part instanceof THREE.Points || part instanceof THREE.Sprite)) return;
        part.geometry.dispose();
        for (const material of [part.material].flat() as THREE.MeshStandardMaterial[]) { material.map?.dispose(); material.dispose(); }
      });
      photo.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
