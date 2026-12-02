import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { CLUB_PHOTOS, clubPhotoOptions } from "./club-photos";

it("keeps historical photos out of an unrelated season or club", () => {
  expect(clubPhotoOptions(81, 2026, "season").every((photo) => photo.id !== "barca-messi-2011")).toBe(true);
  expect(clubPhotoOptions(81, 2026, "iconic")[0].id).toBe("barca-messi-2011");
  expect(clubPhotoOptions(81, 2010, "season")[0].id).toBe("barca-messi-2011");
  expect(clubPhotoOptions(5335, 2025, "season")).toEqual([]);
  expect(clubPhotoOptions(999999, 2026, "iconic")).toEqual([]);
});

it("ships referenced originals with clear provenance and sufficient source resolution", () => {
  expect(new Set(CLUB_PHOTOS.map((photo) => photo.id)).size).toBe(CLUB_PHOTOS.length);
  for (const photo of CLUB_PHOTOS) {
    expect(photo.source.startsWith("https://"), photo.id).toBe(true);
    expect(photo.title.length, photo.id).toBeGreaterThan(10);
    expect(photo.author.length, photo.id).toBeGreaterThan(3);
    expect(Math.max(photo.width, photo.height), photo.id).toBeGreaterThanOrEqual(1600);
    expect(existsSync(new URL(`../../public${photo.src}`, import.meta.url)), photo.id).toBe(true);
  }
});
