import { clubColor, clubProfileVars, contrastRatio, footballClub, onDark, shirtColors, type TeamKey } from "./club-colors";

export type Cloth = { base: string; second: string; thread: string; stripes: boolean };

/** Clubs whose first shirt has vertical stripes. */
const STRIPES = new Set(["67", "71", "77", "78", "80", "81", "90", "92", "98", "102", "108", "109", "263", "354", "397", "402", "1044", "5890"]);
/** The other stripe, when it is a dark colour. White stripes stay as threads: white text sits on top. */
const SECOND: Record<string, string> = { "81": "#164a99", "98": "#17090b", "102": "#0c1016", "108": "#0a0e15", "354": "#b01c2e" };
/** What yellow and white clubs are dyed with when they have no second colour. */
const NIGHT = "#1d2733", GRASS = "#145c39";

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hexOf = (rgb: number[]) => "#" + rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("");
/** Darkens a pale colour without letting it go grey. */
const deeper = (hex: string) => { const rgb = channels(hex), low = Math.min(...rgb); return hexOf(rgb.map((c) => c * 0.96 - low * 0.05)); };
const darker = (hex: string, k: number) => hexOf(channels(hex).map((c) => c * k));
/** Yellow, gold and near-white: they go brown or grey once darkened behind white text. */
const washesOut = (hex: string) => {
  const [r, g, b] = channels(hex), top = Math.max(r, g, b);
  return top - Math.min(r, g, b) < 40 || (r === top && g > r * 0.6 && b < g * 0.8);
};

/** Dyes for the shirt cloth behind a club page: always dark enough for white text. */
export function clothFor(team: TeamKey): Cloth {
  const brand = clubColor("football", team) ?? GRASS, other = clubProfileVars("football", team)["--club-secondary"];
  let base = !washesOut(brand) ? brand : other === brand || washesOut(other) ? NIGHT : other;
  while (contrastRatio("#ffffff", base) < 4.5) base = deeper(base);
  return {
    base,
    second: SECOND[String(team.id)] ?? darker(base, 0.62),
    thread: washesOut(brand) ? brand : "#ffffff",
    stripes: STRIPES.has(String(team.id)),
  };
}

/** Cloth of one colour, for a shirt that is nobody's yet. */
export const plainCloth = (base: string): Cloth => ({ base, second: darker(base, 0.62), thread: "#ffffff", stripes: false });

/** Numbers that are neither white nor the colour of the thread. */
const INK: Record<string, string> = { "81": "#f2b632" };
/** What the name and the number are printed with on that cloth. */
export const inkFor = (team: TeamKey) => INK[String(team.id)] ?? clothFor(team).thread;

export type FigureKit = { shirt: string; trim: string; shorts: string; socks: string; stripes?: boolean; gloves?: boolean };
/** Goalkeeper shirts: the one that stands out most from both teams is worn. */
const KEEPERS = ["#f2d21b", "#28b463", "#ff7a1a", "#14181c"];
const apart = (a: string, b: string) => Math.hypot(...channels(a).map((c, i) => c - channels(b)[i]));

const dressed = (given: TeamKey | null): FigureKit => {
  const team = given && footballClub(given);
  const { color, trim } = team ? shirtColors(team) : { color: null, trim: null };
  const shirt = color ?? "#e8ebe9", stripes = STRIPES.has(String(team?.id ?? ""));
  const second = stripes ? SECOND[String(team!.id)] ?? "#ffffff" : trim ?? "#ffffff";
  return { shirt, trim: second, shorts: shirt === "#ffffff" || shirt === "#e8ebe9" ? "#ffffff" : second, socks: shirt, stripes };
};

/** What the figures of a shot wear. A rival in too similar a shirt changes, as in a real match. */
export function kitsFor(team: TeamKey | null, rival: TeamKey | null): { shooter: FigureKit; rival: FigureKit; keeper: FigureKit } {
  const shooter = dressed(team);
  let other = dressed(rival);
  if (apart(shooter.shirt, other.shirt) < 110) {
    const change = apart(shooter.shirt, "#ffffff") > 160 ? "#ffffff" : NIGHT;
    other = { shirt: change, trim: change, shorts: change, socks: change };
  }
  const shirt = KEEPERS.reduce((best, c) => (Math.min(apart(c, shooter.shirt), apart(c, other.shirt)) > Math.min(apart(best, shooter.shirt), apart(best, other.shirt)) ? c : best));
  return { shooter, rival: other, keeper: { shirt, trim: shirt, shorts: shirt, socks: shirt, gloves: true } };
}

/** A colour for each of two players on a dark plate. When their clubs look alike, the second one takes its other colour or a neutral one. */
export function duelColors(one: TeamKey, two: TeamKey): [string, string] {
  const mine = onDark(clubColor("football", one) ?? "#8b929a");
  const options = [clubColor("football", two) ?? "#8b929a", shirtColors(two).trim, "#ffd35a", "#8fd0ff"].flatMap((c) => (c ? onDark(c) : []));
  return [mine, options.find((c) => apart(c, mine) >= 110)!];
}
