import { tableAfter, type SeasonResult } from "./season-table";

export type SimulatedTeam = { id: number; points: number; gd: number; gf: number };
export type RatedFixture = { home: number; away: number; homeRate: number; awayRate: number };
/** 0 home win, 1 draw, 2 away win. */
export type Outcome = 0 | 1 | 2;

const MAX_GOALS = 14;
const MAX_TRIES = 400;

/** Mulberry32: small, fast and repeatable. */
function randomFrom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function poissonCdf(rate: number): number[] {
  const out: number[] = [];
  let p = Math.exp(-rate);
  let total = p;
  for (let k = 0; k < MAX_GOALS; k++) {
    out.push(total);
    p *= rate / (k + 1);
    total += p;
  }
  return out;
}

const outcomeOf = (x: number, y: number): Outcome => (x > y ? 0 : x === y ? 1 : 2);

/**
 * Plays the remaining fixtures with the model's goal rates (independent Poisson)
 * and counts each team's final place. Ties: goal difference, goals for, then luck.
 */
export function createSimulator({
  teams,
  fixtures,
  seed,
  fixed = {},
}: {
  teams: SimulatedTeam[];
  fixtures: RatedFixture[];
  seed: number;
  /** Results decided by the reader, by fixture index. */
  fixed?: Record<number, Outcome>;
}) {
  const n = teams.length;
  const index = new Map(teams.map((t, i) => [t.id, i]));
  const random = randomFrom(seed);
  const games = fixtures.map((f, i) => ({
    a: index.get(f.home)!,
    b: index.get(f.away)!,
    home: poissonCdf(f.homeRate),
    away: poissonCdf(f.awayRate),
    fixed: fixed[i],
  }));
  const goals = (cdf: number[]) => {
    const u = random();
    let k = 0;
    while (k < MAX_GOALS - 1 && u > cdf[k]) k++;
    return k;
  };
  const points = new Float64Array(n);
  const gd = new Float64Array(n);
  const gf = new Float64Array(n);
  const order = teams.map((_, i) => i);
  const positions = new Uint32Array(n * n);

  const sim = {
    runs: 0,
    /** positions[team * n + place] = times that team finished there. */
    positions,
    step(count: number) {
      for (; count > 0; count--) {
        teams.forEach((t, i) => {
          points[i] = t.points;
          gd[i] = t.gd;
          gf[i] = t.gf;
        });
        for (const g of games) {
          let x = goals(g.home);
          let y = goals(g.away);
          if (g.fixed !== undefined) {
            for (let k = 0; k < MAX_TRIES && outcomeOf(x, y) !== g.fixed; k++) {
              x = goals(g.home);
              y = goals(g.away);
            }
            // Rates that make the chosen result (almost) impossible: use its smallest score.
            if (outcomeOf(x, y) !== g.fixed) [x, y] = [[1, 0], [0, 0], [0, 1]][g.fixed];
          }
          gd[g.a] += x - y;
          gd[g.b] += y - x;
          gf[g.a] += x;
          gf[g.b] += y;
          if (x > y) points[g.a] += 3;
          else if (x < y) points[g.b] += 3;
          else {
            points[g.a]++;
            points[g.b]++;
          }
        }
        for (let i = 0; i < n; i++)
          points[i] = points[i] * 1e6 + (gd[i] + 300) * 1e3 + gf[i] + random();
        order.sort((a, b) => points[b] - points[a]);
        for (let place = 0; place < n; place++) positions[order[place] * n + place]++;
        sim.runs++;
      }
    },
    /** Share of runs in which the team finished in that place (1 = first). */
    probability(id: number, place: number) {
      const i = index.get(id);
      return i === undefined || !sim.runs ? 0 : positions[i * n + place - 1] / sim.runs;
    },
  };
  return sim;
}

export function simulationTeams(
  teams: { id: number; name: string }[],
  results: SeasonResult[],
): SimulatedTeam[] {
  return tableAfter(teams, results, Infinity).map((r) => ({
    id: r.id,
    points: r.points,
    gd: r.gf - r.ga,
    gf: r.gf,
  }));
}

/** A stored report can be older than the results: a played match is not played again. */
export function pendingFixtures<
  T extends { home?: number; away?: number; homeRate: number; awayRate: number },
>(fixtures: T[], results: SeasonResult[]): (T & RatedFixture)[] {
  const played = new Set(results.map((r) => `${r.home}-${r.away}`));
  return fixtures.filter(
    (f): f is T & RatedFixture =>
      f.home != null && f.away != null && !played.has(`${f.home}-${f.away}`),
  );
}

/** Seasons the browser plays before it stops. */
export const LEAGUES = 10000;
