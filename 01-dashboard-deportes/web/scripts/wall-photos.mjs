// Small copies of the club photos for the wall on the front page: node scripts/wall-photos.mjs
import { mkdirSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { WALL_PHOTOS, wallPhoto } from "../src/lib/wall-photos.ts";

const shared = path.resolve(import.meta.dirname, "../public");
mkdirSync(path.join(shared, "photos/wall"), { recursive: true });
const sizes = await Promise.all(WALL_PHOTOS.map(async (file) => {
  const to = path.join(shared, wallPhoto(file));
  await sharp(path.join(shared, "photos/clubs", file)).resize(480, 318, { position: "attention" }).webp({ quality: 72, effort: 6 }).toFile(to);
  return statSync(to).size;
}));
console.log(`${sizes.length} fotos, ${Math.round(sizes.reduce((a, b) => a + b, 0) / 1024)} KB`);
