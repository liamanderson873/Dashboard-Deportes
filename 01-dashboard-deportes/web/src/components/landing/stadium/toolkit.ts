import * as THREE from "three";

export type Kit = {
  /** Phone-sized screen: fewer people, less grass, smaller textures. */
  small: boolean;
  /** Font family list as the page resolves it. */
  font: string;
  /** Repeatable, so the crowd is the same on every visit. */
  random: () => number;
  texture: (width: number, height: number, scale: number, draw: (g: CanvasRenderingContext2D) => void) => THREE.CanvasTexture;
};
export const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const UP = vec(0, 1, 0);

export function createKit(small: boolean, font: string, anisotropy: number): Kit {
  let seed = 7;
  return {
    small,
    font,
    random: () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    texture(width, height, scale, draw) {
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      const g = canvas.getContext("2d")!;
      g.scale(scale, scale);
      draw(g);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = anisotropy;
      return texture;
    },
  };
}
