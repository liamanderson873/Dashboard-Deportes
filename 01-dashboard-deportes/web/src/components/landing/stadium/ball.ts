import * as THREE from "three";
import type { Kit } from "./toolkit";

const smooth = (from: number, to: number, v: number) => THREE.MathUtils.smoothstep(v, from, to);

/** The 32 stitched panels: 12 pentagons and 20 hexagons, taken from an icosahedron. */
function panels() {
  const position = new THREE.IcosahedronGeometry(1, 0).attributes.position;
  const corners: THREE.Vector3[] = [], faces: THREE.Vector3[] = [];
  const at = (i: number) => new THREE.Vector3().fromBufferAttribute(position, i);
  for (let i = 0; i < position.count; i++) if (!corners.some((c) => c.distanceTo(at(i)) < 0.01)) corners.push(at(i));
  for (let i = 0; i < position.count; i += 3) faces.push(at(i).add(at(i + 1)).add(at(i + 2)).normalize());
  // Distances from the centre of a truncated icosahedron to each kind of face.
  return [...corners.map((v) => v.divideScalar(2.32744)), ...faces.map((v) => v.divideScalar(2.26728))];
}

function maps(width: number) {
  const height = width / 2, normals = panels();
  const make = () => Object.assign(document.createElement("canvas"), { width, height });
  const colour = make(), bump = make();
  const a = colour.getContext("2d")!, b = bump.getContext("2d")!;
  const ink = a.createImageData(width, height), relief = b.createImageData(width, height);
  for (let j = 0; j < height; j++) {
    const theta = ((j + 0.5) / height) * Math.PI, ring = Math.sin(theta), y = Math.cos(theta);
    for (let i = 0; i < width; i++) {
      const phi = ((i + 0.5) / width) * 2 * Math.PI, x = -Math.cos(phi) * ring, z = Math.sin(phi) * ring;
      let first = -9, second = -9, panel = 0;
      for (let q = 0; q < 32; q++) {
        const d = x * normals[q].x + y * normals[q].y + z * normals[q].z;
        if (d > first) { second = first; first = d; panel = q; } else if (d > second) second = d;
      }
      const edge = (first - second) * 2.3, seam = smooth(0.004, 0.02, edge), puff = smooth(0, 0.13, edge);
      const grain = ((Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1) * 0.5;
      const black = panel < 12, o = (j * width + i) * 4;
      const shade = ((black ? 24 : 236) + grain * 6) * (0.32 + 0.68 * seam);
      ink.data.set([shade, shade, shade * (black ? 1.06 : 0.975), 255], o);
      const h = 60 + puff * 150 * (0.5 + 0.5 * seam) + grain * 9;
      relief.data.set([h, h, h, 255], o);
    }
  }
  a.putImageData(ink, 0, 0);
  b.putImageData(relief, 0, 0);
  return [colour, bump];
}

export function createBall({ small }: Kit) {
  const [colour, bump] = maps(small ? 512 : 1024).map((canvas) => new THREE.CanvasTexture(canvas));
  colour.colorSpace = THREE.SRGBColorSpace;
  colour.anisotropy = bump.anisotropy = 8;
  colour.wrapS = bump.wrapS = THREE.RepeatWrapping;
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 64, 48),
    new THREE.MeshPhysicalMaterial({ map: colour, bumpMap: bump, bumpScale: 2.2, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.45 }),
  );
  ball.castShadow = true;
  return ball;
}
