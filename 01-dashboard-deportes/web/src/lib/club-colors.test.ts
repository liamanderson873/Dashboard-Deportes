import { describe, expect, it } from "vitest";
import logos from "./team-logos.json";
import {
  accentFor,
  clubColor,
  clubProfileVars,
  clubStripeVars,
  clubVars,
  competitionColor,
  contrastRatio,
  matchStripeVars,
  readableOn,
} from "./club-colors";
import { CLUB_COLORS, COMPETITION_COLORS } from "./club-colors-data";

const HEX = /^#[0-9a-f]{6}$/i;

describe("clubColor", () => {
  it("finds a club by football-data id and by name", () => {
    expect(clubColor("football", { id: 81 })).toBe("#a50044");
    expect(clubColor("football", { id: "81" })).toBe("#a50044");
    expect(clubColor("football", { name: "FC Barcelona" })).toBe("#a50044");
    expect(clubColor("football", { name: "Barcelona" })).toBe("#a50044");
    expect(clubColor("football", { name: "Atlético de Madrid" })).toBe("#cb3524");
    expect(clubColor("football", { name: "Atletico Madrid" })).toBe("#cb3524");
    expect(clubColor("football", { name: "Athletic Bilbao" })).toBe(
      clubColor("football", { id: 77 }),
    );
  });

  it("finds an NBA team by id and name", () => {
    expect(clubColor("nba", { id: 1610612747 })).toBe("#fdb927");
    expect(clubColor("nba", { name: "Los Angeles Lakers" })).toBe("#fdb927");
  });

  it("returns null for unknown clubs", () => {
    expect(clubColor("football", { id: 999999 })).toBeNull();
    expect(clubColor("football", { name: "Nadie FC" })).toBeNull();
    expect(clubColor("football", {})).toBeNull();
  });

  it("covers every entry of team-logos.json", () => {
    for (const sport of ["football", "nba"] as const)
      for (const id of Object.keys(logos[sport]))
        expect(clubColor(sport, { id }), `${sport} ${id}`).not.toBeNull();
  });

  it("knows the Segunda clubs that only the shot provider brings", () => {
    const names = ["AD Ceuta", "Albacete Balompié", "Almería", "Burgos Club de Fútbol", "CD Castellón", "CD Eldense", "CD Tenerife", "CE Sabadell", "Celta Fortuna", "Cádiz", "Córdoba", "Eibar", "FC Andorra", "Granada", "Real Sociedad B", "Sporting Gijón"];
    for (const name of names) expect(clubColor("football", { name }), name).not.toBeNull();
    expect(clubColor("football", { id: 1000001264 })).toBe(clubColor("football", { name: "Almería" }));
  });

  it("only holds valid six-digit hex values", () => {
    for (const c of [
      ...Object.values(CLUB_COLORS.football),
      ...Object.values(CLUB_COLORS.nba),
    ])
      expect(c[0]).toMatch(HEX);
    for (const c of Object.values(COMPETITION_COLORS)) expect(c).toMatch(HEX);
  });
});

describe("accentFor", () => {
  it("falls back to the competition colour", () => {
    expect(accentFor("football", { id: 999999 }, "pd")).toBe(competitionColor("pd"));
    expect(accentFor("football", null, "pl")).toBe(competitionColor("pl"));
    expect(accentFor("football", { id: 81 }, "pd")).toBe("#a50044");
  });
});

describe("competitionColor", () => {
  it("has a distinct colour for every competition", () => {
    const slugs = ["pd", "pl", "sa", "bl1", "fl1", "nba"];
    const colors = slugs.map(competitionColor);
    for (const c of colors) expect(c).toMatch(HEX);
    expect(new Set(colors).size).toBe(slugs.length);
  });
});

describe("contrast helpers", () => {
  it("computes WCAG contrast", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
  it("readableOn needs 4.5", () => {
    expect(readableOn("#d4a72c", "#ffffff")).toBe(false);
    expect(readableOn("#d4a72c", "#17191c")).toBe(true);
  });
});

describe("clubVars", () => {
  it("reserves secondary colours for club profiles", () => {
    const lakers = clubProfileVars("nba", { id: 1610612747 });
    expect(lakers["--club"]).toBe("#fdb927");
    expect(lakers["--club-secondary"]).toBe("#552583");
    expect(contrastRatio(lakers["--club-nav"], "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(clubVars("#fdb927")).not.toHaveProperty("--club-secondary");
  });
  it("uses separate readable accents for light pages and dark panels", () => {
    expect(clubVars("#a50044")).toEqual({
      "--club": "#a50044",
      "--club-ink": "#a50044",
      "--accent": "#a50044",
      "--club-readable": "#a50044",
      "--club-accent": "#f2f3f5",
      "--on-accent": "#ffffff",
    });
  });
  it("resets --club-ink when the colour does not read on white", () => {
    const vars = clubVars("#d4a72c");
    expect(vars["--club"]).toBe("#d4a72c");
    expect(contrastRatio(vars["--accent"], "#dbe8df")).toBeGreaterThanOrEqual(4.5);
    expect(vars["--club-ink"]).toBe("initial");
    expect(vars["--on-accent"]).toBe("#ffffff");
  });
  it("keeps every club accent legible on the approved light surfaces", () => {
    for (const sport of Object.values(CLUB_COLORS))
      for (const [color] of Object.values(sport)) {
        const vars = clubVars(color);
        for (const surface of ["#ffffff", "#dbe8df", "#eddfc9"])
          expect(contrastRatio(vars["--accent"], surface), color).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(vars["--on-accent"], vars["--accent"]), color).toBeGreaterThanOrEqual(4.5);
      }
  });
  it("resets the club vars without a colour", () => {
    expect(clubVars(null)).toEqual({ "--club": "initial", "--club-ink": "initial" });
  });
});

describe("clubStripeVars", () => {
  it("sets only the stripe colour and ink, never accent", () => {
    expect(clubStripeVars("#a50044")).toEqual({ "--club": "#a50044", "--club-ink": "#a50044" });
    expect(clubStripeVars("#fde100")).toEqual({ "--club": "#fde100", "--club-ink": "initial" });
    const v = clubStripeVars("#a50044");
    expect(v).not.toHaveProperty("--accent");
    expect(v).not.toHaveProperty("--on-accent");
  });
  it("resets both when there is no colour", () => {
    expect(clubStripeVars(null)).toEqual({ "--club": "initial", "--club-ink": "initial" });
  });
});

describe("matchStripeVars", () => {
  it("puts the home club on the left stripe and the away club on the right", () => {
    expect(matchStripeVars("#a50044", "#fde100")).toEqual({
      "--club": "#a50044",
      "--club-ink": "#a50044",
      "--club-away": "#fde100",
    });
  });
  it("resets a side without a colour", () => {
    expect(matchStripeVars(null, null)).toEqual({
      "--club": "initial",
      "--club-ink": "initial",
      "--club-away": "initial",
    });
  });
});
