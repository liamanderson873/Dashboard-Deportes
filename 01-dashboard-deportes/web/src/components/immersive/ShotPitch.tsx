"use client";

import { vars } from "@/lib/css-vars";
import { shirtName } from "@/lib/es-format";
import { shotLine, type Replay, type ReplayShot } from "@/lib/replay";
import { FootballTeamLogo } from "../TeamCrest";
import { Flap } from "./kit";

const HOME = "#6fa0f2", AWAY = "#ef8b3c";

/** Raises the name of each goal just enough to clear its neighbours. */
function labelLifts(shots: ReplayShot[], width: number) {
  const small = width < 900;
  const w = Math.min(1000, width - 70), h = small ? w * 0.4 : 400;
  const placed: { x: number; y: number; w: number }[] = [];
  const lifts = new Map<ReplayShot, number>();
  for (const s of shots.filter((s) => s.goal).sort((a, b) => a.x - b.x)) {
    const own = (shirtName(s.player).length + s.label.length + 1) * (small ? 6.8 : 8.6) + (small ? 14 : 20);
    const x = (s.x / 100) * w;
    let y = (s.y / 100) * h - 16 - (s.xg ?? 0) * (small ? 80 : 150), lift = 0;
    while (lift < 14 && placed.some((p) => Math.abs(p.x - x) < (p.w + own) / 2 && Math.abs(p.y - y) < (small ? 21 : 28))) {
      lift++;
      y -= 9;
    }
    placed.push({ x, y, w: own });
    lifts.set(s, lift);
  }
  return lifts;
}

/** Tilted grass with one beam of light per shot. The taller the beam, the clearer the chance. */
export function ShotPitch({ shots, width, picked, near }: { shots: ReplayShot[]; width: number; picked?: number; near?: number | null }) {
  const lifts = labelLifts(shots, width);
  const line = picked !== undefined && shots[picked] ? shotLine(shots[picked]) : null;
  return (
    <div className="mk-pitch3d">
      <svg viewBox="0 0 105 68" aria-hidden="true">
        <g fill="none" stroke="#f3f7f0" strokeOpacity=".85" strokeWidth=".4">
          <rect x=".2" y=".2" width="104.6" height="67.6" />
          <path d="M52.5 0v68" />
          <circle cx="52.5" cy="34" r="9.15" />
          {[0, 1].map((k) => (
            <path key={k} transform={k ? "translate(105 68) rotate(180)" : undefined} d="M0 13.84h16.5v40.32H0M0 24.84h5.5v18.32H0M16.5 26.7a9.15 9.15 0 0 1 0 14.6" />
          ))}
        </g>
        {line && <path key={picked} className="mk-shot-line" pathLength={1} d={`M${line.map((p) => p.join(" ")).join("L")}`} />}
      </svg>
      {shots.map((s, i) => (
        <span
          key={i}
          className={s.goal ? "mk-beam mk-is-goal" : "mk-beam"}
          data-picked={i === picked || undefined}
          data-near={i === near || undefined}
          style={{ left: `${s.x}%`, top: `${s.y}%`, ...vars({ "--x": s.xg ?? 0, "--c": s.home ? HOME : AWAY, "--n": lifts.get(s) ?? 0 }) }}
        >
          <i />
          {(s.goal || i === picked || i === near) && <b>{shirtName(s.player)} {s.label}</b>}
        </span>
      ))}
    </div>
  );
}

export function Scoreline({ match, home, away, minute, motion }: { match: Replay; home: number; away: number; minute: number; motion: boolean }) {
  return (
    <div className="mk-scoreline">
      <FootballTeamLogo id={match.home.localId} name={match.home.name} size={46} />
      <b>{match.home.short}</b>
      <Flap value={home} motion={motion} />
      <span className="mk-clock">{minute}′</span>
      <Flap value={away} motion={motion} />
      <b>{match.away.short}</b>
      <FootballTeamLogo id={match.away.localId} name={match.away.name} size={46} />
    </div>
  );
}

export function MatchChips({ matches, selected, onSelect, className = "" }: { matches: Replay[]; selected: number; onSelect: (i: number) => void; className?: string }) {
  return (
    <div className={`mk-chips ${className}`} role="group" aria-label="Elegir partido">
      {matches.map((q, i) => (
        <button key={q.id} type="button" aria-pressed={i === selected} onClick={() => onSelect(i)}>
          <FootballTeamLogo id={q.home.localId} name={q.home.name} size={26} />
          <b>{q.homeGoals}-{q.awayGoals}</b>
          <FootballTeamLogo id={q.away.localId} name={q.away.name} size={26} />
          <span className="mk-hidden-text">{q.home.name} – {q.away.name}</span>
        </button>
      ))}
    </div>
  );
}
export const shotColor = (home: boolean) => (home ? HOME : AWAY);
