/** Provider coordinates are preserved: neither team nor period implies attack direction. */
export const object = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
export const finite = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const count = (v: unknown) => {
  const n = finite(v);
  return n !== null && n >= 0 && Number.isInteger(n) ? n : null;
};
export type FootballShot = {
  key: string;
  playerId: number | null;
  x: number;
  y: number;
  home: boolean;
  minute: string;
  outcome: string;
  ownGoal: boolean;
  xg: number | null;
  estimated: boolean | null;
  body: string | null;
  gm: { y: number; z: number } | null;
  block: { x: number; y: number } | null;
  situation: string | null;
};
export function footballShots(raw: unknown): FootballShot[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((value, index) => {
    const s = object(value),
      p = object(s.pos),
      x = finite(p.x),
      y = finite(p.y);
    if (
      x === null ||
      y === null ||
      x < 0 ||
      x > 100 ||
      y < 0 ||
      y > 100 ||
      typeof s.home !== "boolean" ||
      s.sit === "shootout"
    )
      return [];
    const xg = finite(s.xg),
      id = count(s.player_id),
      min = count(s.min),
      added = count(s.added),
      gmPos = object(s.gm),
      gmY = finite(gmPos.y),
      gmZ = finite(gmPos.z),
      blockPos = object(s.block),
      blockX = finite(blockPos.x),
      blockY = finite(blockPos.y);
    return [
      {
        key: String(index),
        playerId: id !== null && id > 0 ? id : null,
        x,
        y,
        home: s.home,
        minute: min === null ? "—" : `${min}${added ? `+${added}` : ""}`,
        outcome: typeof s.type === "string" ? s.type : "unknown",
        // El proveedor marca los autogoles con gtype "own"; `home` y las coordenadas ya son las del equipo que marca.
        ownGoal: s.sit === "own-goal" || s.gtype === "own",
        xg: xg !== null && xg >= 0 && xg <= 1 ? xg : null,
        estimated: typeof s.xg_estimated === "boolean" ? s.xg_estimated : null,
        body: typeof s.body === "string" ? s.body : null,
        gm: gmY !== null && gmZ !== null ? { y: gmY, z: gmZ } : null,
        block:
          blockX !== null && blockY !== null
            ? { x: blockX, y: blockY }
            : null,
        situation: typeof s.sit === "string" ? s.sit : null,
      },
    ];
  });
}
export function passing(raw: unknown) {
  const m = object(raw),
    attempted = count(m.total_pass),
    done = count(m.accurate_pass);
  const completed =
    done !== null && (attempted === null || done <= attempted) ? done : null;
  return {
    attempted,
    completed,
    accuracy:
      attempted !== null && attempted > 0 && completed !== null
        ? (100 * completed) / attempted
        : null,
  };
}
export type FootballActivity = {
  matchId: number;
  date: string;
  home: string;
  away: string;
  shots: FootballShot[];
  shotCoverage: boolean;
  passing: ReturnType<typeof passing>;
};
export type MatchPeriod = "all" | "first_half" | "second_half";
export function teamStat(
  root: unknown,
  period: MatchPeriod,
  side: "home" | "away",
  key: string,
): number | null {
  const stats = object(object(root).stats),
    group = period === "all" ? stats : object(stats[period]),
    team = object(group[side]);
  const n =
    key === "xg"
      ? (finite(object(team.xg).actual) ?? finite(team.expected_goals))
      : finite(team[key]);
  return n !== null && n >= 0 ? n : null;
}
export function teamXgLabel(
  root: unknown,
  period: MatchPeriod,
  side: "home" | "away",
) {
  const stats = object(object(root).stats),
    group = period === "all" ? stats : object(stats[period]),
    xg = object(object(group[side]).xg);
  return xg.estimated === true
    ? "estimado"
    : xg.estimated === false
      ? "proveedor"
      : "origen no indicado";
}
