import * as THREE from "three";
import type { ShotCloud } from "@/lib/shot-cloud";
import type { Kit } from "./toolkit";

const FEET = 0.3048;
/** NBA half court to scale, with the hoop over the origin. */
export function createCourt({ texture, small, random }: Kit, dark: THREE.Material) {
  const wood = texture(36, 30, small ? 40 : 60, (g) => {
    g.fillStyle = "#4a2114";
    g.fillRect(0, 0, 36, 30);
    g.save();
    g.beginPath();
    g.rect(18 - 7.62, 8 - 1.6, 15.24, 23);
    g.clip();
    for (let i = 0; i < 180; i++) {
      const tone = 150 + random() * 26;
      g.fillStyle = `rgb(${tone + 52},${tone + 6},${tone - 52})`;
      g.fillRect(i * 0.2, 0, 0.2, 30);
    }
    g.restore();
    g.translate(18, 8);
    g.scale(FEET, FEET);
    g.strokeStyle = "#fff";
    g.lineWidth = 0.28;
    g.fillStyle = "rgba(130,59,29,.86)";
    g.fillRect(-8, -5.25, 16, 19);
    g.strokeRect(-25, -5.25, 50, 47);
    g.strokeRect(-8, -5.25, 16, 19);
    g.beginPath(); g.arc(0, 13.75, 6, 0, 7); g.stroke();
    const a = Math.atan2(8.95, 22);
    g.beginPath(); g.moveTo(-22, -5.25); g.lineTo(-22, 8.95); g.arc(0, 0, 23.75, Math.PI - a, a, true); g.lineTo(22, -5.25); g.stroke();
    g.beginPath(); g.arc(0, 0, 4, 0, Math.PI); g.stroke();
  });
  const group = new THREE.Group();
  const floor = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.42, transparent: true, opacity: 0 });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const court = add(new THREE.PlaneGeometry(36, 30), floor, 0, 0.02, 7);
  court.rotation.x = -Math.PI / 2;
  court.receiveShadow = true;
  add(new THREE.TorusGeometry(0.23, 0.018, 10, 40), new THREE.MeshStandardMaterial({ color: "#e4572e" }), 0, 3.05, 0).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(1.83, 1.07, 0.04), new THREE.MeshStandardMaterial({ color: "#fff", transparent: true, opacity: 0.55 }), 0, 3.45, -0.4);
  add(new THREE.CylinderGeometry(0.09, 0.12, 3.6, 10), dark, 0, 1.8, -1.5);
  add(new THREE.BoxGeometry(0.1, 0.1, 1.1), dark, 0, 3.3, -0.95);
  group.visible = false;
  return { group, floor };
}

/** One dot per real shot. The same dots move from the pitch to the goal and then to the court. */
export function createShots(football: ShotCloud, nba: ShotCloud | null) {
  const total = Math.max(football.count, nba?.count ?? 0);
  const pitch = new Float32Array(total * 3), mouth = new Float32Array(total * 3), court = new Float32Array(total * 3);
  /** Football, goal, NBA basket, random delay. */
  const kind = new Float32Array(total * 4);
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < total; i++) {
    const kick = i < football.count, scored = i < football.hits;
    const x = kick ? football.xy[i * 2] / 100 : 0, z = kick ? football.xy[i * 2 + 1] / 100 : 20;
    const crossed = scored && football.mouth[i * 2 + 1] >= 0;
    pitch.set([x, kick ? 0.06 : -2, z], i * 3);
    mouth.set(crossed ? [football.mouth[i * 2] / 1000, football.mouth[i * 2 + 1] / 1000, 0.02] : [x, -2, kick ? z : 6], i * 3);
    court.set(nba && i < nba.count ? [nba.xy[i * 2] / 100, 0.06, nba.xy[i * 2 + 1] / 100] : [0, -2, 6], i * 3);
    kind.set([kick ? 1 : 0, scored ? 1 : 0, nba && i < nba.hits ? 1 : 0, random()], i * 4);
  }
  const geometry = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.BufferAttribute(pitch, 3))
    .setAttribute("a1", new THREE.BufferAttribute(mouth, 3))
    .setAttribute("a2", new THREE.BufferAttribute(court, 3))
    .setAttribute("fl", new THREE.BufferAttribute(kind, 4));
  const uniforms = { f: { value: 0 }, px: { value: 1 } };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `
      attribute vec3 a1, a2; attribute vec4 fl; uniform float f, px; varying vec4 c;
      void main() {
        float d = fl.w * .45;
        float k0 = smoothstep(d, d + .5, f), k1 = smoothstep(1. + d, 1.55 + d, f), k2 = smoothstep(2. + d, 2.55 + d, f);
        vec3 p = position;
        p.y += sin(k0 * 3.1416) * (2. + fl.w * 7.);
        vec3 q = mix(p, a1, k1);
        q.y += sin(k1 * 3.1416) * (1. + fl.w * 5.) * fl.y;
        vec3 w = mix(q, a2, k2);
        w.y += sin(k2 * 3.1416) * (1.5 + fl.w * 6.);
        vec4 mv = modelViewMatrix * vec4(w, 1.);
        float foot = k0 * fl.x * (1. - k2) * mix(1., fl.y, k1);
        float al = foot * mix(.42, 1., fl.y) + k2 * mix(.2, .5, fl.z);
        vec3 kick = mix(vec3(.93, .97, .94), vec3(1., .7, .12), fl.y);
        vec3 hoop = mix(vec3(.16, .07, .03), vec3(1., .93, .78), fl.z);
        c = vec4(mix(kick, hoop, k2), al);
        float size = mix(mix(mix(.17, .3, fl.y), .085, k1), .055, k2);
        gl_PointSize = max(1.2, size * px / -mv.z);
        gl_Position = al < .012 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec4 c;
      void main() {
        float d = length(gl_PointCoord - .5);
        if (d > .5 || c.a < .01) discard;
        gl_FragColor = vec4(c.rgb, c.a * smoothstep(.5, .36, d));
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  return { points, uniforms, football: football.count, total };
}
