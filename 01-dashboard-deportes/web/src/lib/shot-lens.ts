/*
 * Every shot of the season with what the lens can filter by. Each column is a plain
 * array with one number per shot, goals first, so 27 000 shots travel in one small answer.
 */
export const BODIES = ["right-foot", "left-foot", "head", "other"] as const;
export const PLAYS = ["assisted", "regular", "fast-break", "corner", "set-piece", "throw-in-set-piece", "free-kick", "penalty"] as const;

export type LensTeam = { localId: number | null; name: string; short: string; /** Slug of its league. */ league: string };
export type LensData = {
  teams: LensTeam[];
  /** [id of the match, home team, away team], teams by their place in `teams`. */
  matches: [id: number, home: number, away: number][];
  players: [id: number, name: string][];
  goals: number;
  /** Centimetres from the centre, and centimetres to the goal line. */
  x: number[];
  y: number[];
  /** Expected goals in thousandths; -1 when nobody worked it out. */
  xg: number[];
  /** Home side, body part and kind of play in one number. See `packKind`. */
  kind: number[];
  match: number[];
  /** -1 when the provider does not say who. */
  player: number[];
  /** Place of the shot in the list of its match, to ask for it again. */
  n: number[];
  /** Only for goals: where the ball crossed the line, in centimetres. null when unknown. */
  mouth: ([x: number, z: number] | null)[];
};

const place = (list: readonly string[], value: string | null, other: number) => { const at = value === null ? -1 : list.indexOf(value); return at < 0 ? other : at; };
export const packKind = (home: boolean, body: string | null, play: string | null) => (home ? 1 : 0) + place(BODIES, body, 3) * 2 + place(PLAYS, play, 1) * 8;
export const unpackKind = (kind: number) => ({ home: (kind & 1) === 1, body: BODIES[(kind >> 1) & 3], play: PLAYS[(kind >> 3) & 7] });

/** Kinds of play as somebody would ask for them. */
export const PLAY_GROUPS = {
  open: ["assisted", "regular"], counter: ["fast-break"], corner: ["corner"], set: ["set-piece", "throw-in-set-piece"], free: ["free-kick"], penalty: ["penalty"],
} as const satisfies Record<string, readonly (typeof PLAYS)[number][]>;
export type LensFilter = { league: string; team: number | null; body: "" | (typeof BODIES)[number]; play: "" | keyof typeof PLAY_GROUPS };

/** Places of the shots that pass the filter, goals first. */
export function lensShots(data: LensData, { league, team, body, play }: LensFilter): number[] {
  const kept: number[] = [], plays: readonly string[] = play ? PLAY_GROUPS[play] : [];
  for (let i = 0; i < data.x.length; i++) {
    const kind = unpackKind(data.kind[i]), [, home, away] = data.matches[data.match[i]], side = kind.home ? home : away;
    if ((team !== null && side !== team) || (league && data.teams[side].league !== league)) continue;
    if ((body && kind.body !== body) || (play && !plays.includes(kind.play))) continue;
    kept.push(i);
  }
  return kept;
}

export type Lens = { x: number; y: number; radius: number };
export type Reading = {
  shots: number;
  /** Places of the goals inside. */
  goals: number[];
  /** Goals the chances were worth, null when some of them have no figure. */
  expected: number | null;
  scorers: { player: number; goals: number; shots: number }[];
};
/** What there is inside the circle. Metres. */
export function readLens(data: LensData, shots: number[], { x, y, radius }: Lens): Reading {
  const goals: number[] = [], people = new Map<number, { player: number; goals: number; shots: number }>();
  const cx = x * 100, cy = y * 100, reach = (radius * 100) ** 2;
  let count = 0, expected: number | null = 0;
  for (const i of shots) {
    if ((data.x[i] - cx) ** 2 + (data.y[i] - cy) ** 2 > reach) continue;
    const goal = i < data.goals, who = data.player[i];
    count++;
    if (goal) goals.push(i);
    expected = expected === null || data.xg[i] < 0 ? null : expected + data.xg[i] / 1000;
    if (who < 0) continue;
    const row = people.get(who) ?? { player: who, goals: 0, shots: 0 };
    people.set(who, { player: who, goals: row.goals + (goal ? 1 : 0), shots: row.shots + 1 });
  }
  const scorers = [...people.values()].filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals || a.shots - b.shots || a.player - b.player);
  return { shots: count, goals, expected, scorers };
}
