import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { CLUB_PHOTOS, clubPhotoOptions } from "./club-photos";
import teams from "./club-photo-teams.json";

it("keeps historical photos out of an unrelated season or club", () => {
  expect(clubPhotoOptions(81, 2026, "season").every((photo) => photo.id !== "barca-messi-2011")).toBe(true);
  expect(clubPhotoOptions(81, 2026, "iconic")[0].id).toBe("barca-messi-2011");
  expect(clubPhotoOptions(81, 2010, "season")).toEqual([]);
  expect(clubPhotoOptions(81, 2025, "iconic")).toEqual([]);
  expect(clubPhotoOptions(5335, 2025, "season")).toEqual([]);
  expect(clubPhotoOptions(999999, 2026, "iconic")).toEqual([]);
});

it("ships referenced originals with clear provenance and sufficient source resolution", () => {
  expect(new Set(CLUB_PHOTOS.map((photo) => photo.id)).size).toBe(CLUB_PHOTOS.length);
  for (const photo of CLUB_PHOTOS) {
    expect(photo.source.startsWith("https://"), photo.id).toBe(true);
    expect(photo.title.length, photo.id).toBeGreaterThan(10);
    expect(photo.author.length, photo.id).toBeGreaterThan(3);
    if (photo.qualityException) {
      expect(photo.qualityException.length, photo.id).toBeGreaterThan(20);
      expect(Math.max(photo.width, photo.height), photo.id).toBeGreaterThanOrEqual(1280);
    } else {
      expect(Math.max(photo.width, photo.height), photo.id).toBeGreaterThanOrEqual(1600);
    }
    expect(existsSync(new URL(`../../public${photo.src}`, import.meta.url)), photo.id).toBe(true);
  }
});

it("covers every current club with a season photo and a historical alternative", () => {
  expect(teams).toHaveLength(96);
  expect(new Set(teams.map(t => t.teamId)).size).toBe(96);
  for (const team of teams) {
    expect(clubPhotoOptions(team.teamId, 2026, "season").length, `${team.competition} ${team.teamId} season`).toBeGreaterThan(0);
    expect(clubPhotoOptions(team.teamId, 2026, "iconic").length, `${team.competition} ${team.teamId} iconic`).toBeGreaterThan(0);
  }
});

it("knows who appears in a photo, and only for photos of the season", () => {
  expect(CLUB_PHOTOS.filter((photo) => photo.players?.includes(745)).map((photo) => photo.id)).toEqual(["barca-actual-2026"]);
  for (const photo of CLUB_PHOTOS.filter((p) => p.players)) expect(photo.mode, photo.id).toBe("season");
});
