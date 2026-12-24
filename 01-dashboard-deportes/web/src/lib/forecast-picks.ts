import type { Outcome } from "./season-simulator";

export const PICKS_KEY = "marcador.picks.v1";
const LIMIT = 500;

/** Match id to the reader's pick. Kept in this browser only. */
export type Picks = Record<number, Outcome>;
export type Probabilities = { home: number; draw: number; away: number };
export type PickedMatch = {
  id: number;
  probabilities: Probabilities;
  homeGoals: number | null;
  awayGoals: number | null;
};

const isOutcome = (v: unknown): v is Outcome => v === 0 || v === 1 || v === 2;

export function parsePicks(raw: string | null): Picks {
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter(([id, pick]) => /^[1-9]\d*$/.test(id) && isOutcome(pick)),
    );
  } catch {
    return {};
  }
}

export function setPick(picks: Picks, id: number, pick: Outcome | null): Picks {
  const next = { ...picks };
  if (pick === null) delete next[id];
  else next[id] = pick;
  // Integer keys come out in ascending order, so the oldest ids go first.
  const extra = Object.keys(next).length - LIMIT;
  if (extra > 0) for (const old of Object.keys(next).slice(0, extra)) delete next[Number(old)];
  return next;
}

export function modelPick({ home, draw, away }: Probabilities): Outcome {
  return home >= draw && home >= away ? 0 : draw >= away ? 1 : 2;
}

export const resultOf = (home: number, away: number): Outcome =>
  home > away ? 0 : home === away ? 1 : 2;

/** How many the reader and the model got right among the picked matches that ended. */
export function scoreboard(picks: Picks, matches: PickedMatch[]) {
  const out = { played: 0, you: 0, model: 0, waiting: 0 };
  for (const m of matches) {
    const pick = picks[m.id];
    if (pick === undefined) continue;
    if (m.homeGoals === null || m.awayGoals === null) {
      out.waiting++;
      continue;
    }
    const result = resultOf(m.homeGoals, m.awayGoals);
    out.played++;
    if (pick === result) out.you++;
    if (modelPick(m.probabilities) === result) out.model++;
  }
  return out;
}
