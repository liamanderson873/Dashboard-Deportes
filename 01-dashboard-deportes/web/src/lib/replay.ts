import { type FootballShot } from "./football-events";
import { shotPath, type Point3 } from "./shot-geometry";

export type ReplayShot = {
  /** Match clock, added time included, so 45+3 comes after 45 and 90+2 after 90. */
  time: number;
  label: string;
  home: boolean;
  goal: boolean;
  own: boolean;
  outcome: string;
  xg: number | null;
  /** Percent of the pitch, home side attacking to the right. */
  x: number;
  y: number;
  player: string;
  /** What the provider says of the shot; left out where nobody can open it. */
  raw?: FootballShot;
};
export type Replay = {
  id: number;
  date: string;
  home: ReplayTeam;
  away: ReplayTeam;
  homeGoals: number;
  awayGoals: number;
  shots: ReplayShot[];
};
export type ReplayTeam = { localId: number | null; name: string; short: string };

const LENGTH = 105, WIDTH = 68;
const PER_CENT = 11 / 11.5;

export function replayShots(shots: FootballShot[], names: ReadonlyMap<number, string>): ReplayShot[] {
  return shots
    .flatMap((s) => {
      const [minute, added = 0] = s.minute.split("+").map(Number);
      if (!Number.isFinite(minute)) return [];
      const depth = ((s.x * PER_CENT) / LENGTH) * 100;
      return [{
        time: minute + added,
        label: `${s.minute}′`,
        home: s.home,
        goal: s.outcome === "goal",
        own: s.ownGoal,
        outcome: s.outcome,
        xg: s.xg,
        x: s.home ? 100 - depth : depth,
        y: s.home ? s.y : 100 - s.y,
        player: (s.playerId !== null && names.get(s.playerId)) || "",
        raw: s,
      }];
    })
    .sort((a, b) => a.time - b.time);
}

export const replayLength = (replay: Replay) => Math.max(90, replay.shots.at(-1)?.time ?? 90);

/** The path of the ball on a 105 × 68 pitch, as the replay draws it. */
export function shotLine(s: ReplayShot): [[number, number], [number, number]] | null {
  const path = s.raw && shotPath(s.raw);
  if (!path?.end) return null;
  const place = (p: Point3): [number, number] => (s.home ? [LENGTH - p.d, p.x] : [p.d, WIDTH - p.x]);
  return [place(path.start), place(path.end)];
}

/** What the scoreboard says once the clock reaches `minute`. Own goals count as goals, never as xG. */
export function replayAt(shots: ReplayShot[], minute: number) {
  const shown = shots.filter((s) => s.time <= minute);
  const side = (home: boolean) => {
    const own = shown.filter((s) => s.home === home);
    return {
      goals: own.filter((s) => s.goal).length,
      xg: own.reduce((sum, s) => sum + (s.own ? 0 : (s.xg ?? 0)), 0),
    };
  };
  return { shown, home: side(true), away: side(false) };
}

/** Expected goals of one side after each minute, from 0 to `end`. */
export function xgByMinute(shots: ReplayShot[], home: boolean, end: number): number[] {
  const values = Array<number>(end + 1).fill(0);
  for (const s of shots) if (s.home === home && !s.own) values[s.time] += s.xg ?? 0;
  for (let i = 1; i <= end; i++) values[i] += values[i - 1];
  return values;
}

const OUTCOMES: Record<string, string> = { save: "parado", block: "bloqueado", post: "al palo" };
export const outcomeLabel = (s: ReplayShot) =>
  s.goal ? (s.own ? "gol en propia" : "gol") : (OUTCOMES[s.outcome] ?? "fuera");
