"use client";

import Link from "@/components/Link";
import { useRef, useState, type PointerEvent } from "react";
import { decimal } from "@/lib/es-format";
import { outcomeLabel, replayAt, replayLength, type Replay } from "@/lib/replay";
import { RisingTitle, useMotionOn } from "../immersive/kit";
import { MatchChips, Scoreline, ShotPitch } from "../immersive/ShotPitch";
import { useWidth } from "../immersive/use-width";
import { useScrollStep } from "./use-scroll-step";

/** A finished match whose clock runs with the scroll. */
export function LiveMatch({ id, matches, base }: { id: string; matches: Replay[]; base: string }) {
  const motion = useMotionOn(), width = useWidth();
  const section = useRef<HTMLElement>(null), camera = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(() => {
    const goals = matches.map((q) => q.homeGoals + q.awayGoals);
    return goals.indexOf(Math.max(...goals));
  });
  const match = matches[i], end = replayLength(match);
  const [minute] = useScrollStep(section, end, (p) => Math.round(Math.min(1, Math.max(0, (p - 0.06) / 0.84)) * end));
  const { shown, home, away } = replayAt(match.shots, minute);
  const tilt = (e: PointerEvent) => {
    if (motion && e.pointerType === "mouse") camera.current?.style.setProperty("--rz", `${(0.5 - e.clientX / window.innerWidth) * 15}deg`);
  };
  return (
    <section id={id} className="mk-pinned" ref={section} style={{ height: "420vh" }} onPointerMove={tilt}>
      <div className="mk-pinned-view mk-night-match">
        <div className="mk-match-head">
          <RisingTitle text="Un partido, remate a remate" motion={motion} />
          <p>Baja para que corra el reloj. Las barras altas eran las ocasiones más claras.</p>
          <MatchChips matches={matches} selected={i} onSelect={setI} />
        </div>
        <Scoreline match={match} home={home.goals} away={away.goals} minute={minute} motion={motion} />
        <div className="mk-stage" ref={camera}><ShotPitch key={match.id} shots={shown} width={width} /></div>
        <div className="mk-match-foot">
          <div className="mk-xg-balance">
            <b>{decimal(home.xg)}</b>
            <div role="img" aria-label={`Goles esperados: ${match.home.short} ${decimal(home.xg)}, ${match.away.short} ${decimal(away.xg)}`}>
              <i style={{ flex: home.xg + 0.02 }} /><u style={{ flex: away.xg + 0.02 }} />
            </div>
            <b>{decimal(away.xg)}</b>
          </div>
          <p>Goles esperados (xG): los que saldrían de media con esas ocasiones.</p>
          <ol>
            {shown.map((shot, k) => ({ shot, k })).slice(-3).reverse().map(({ shot, k }) => (
              <li key={k} data-goal={shot.goal}>
                <span>{shot.label}</span><b>{shot.player || "Sin nombre"}</b>
                <em>{outcomeLabel(shot)}, {shot.xg === null ? "sin xG" : `${decimal(shot.xg)} xG`}</em>
              </li>
            ))}
          </ol>
          <Link className="mk-btn" href={`${base}/partidos`}>Ver los partidos</Link>
        </div>
      </div>
    </section>
  );
}
