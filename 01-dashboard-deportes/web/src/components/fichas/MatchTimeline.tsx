import type { ReactNode } from "react";
import { vars } from "@/lib/css-vars";
import type { MatchEvent } from "@/lib/timeline";

const NAMES: Record<MatchEvent["kind"], string> = { goal: "Gol", yellow: "Amarilla", "second-yellow": "Segunda amarilla", red: "Roja", change: "Cambio" };

/** The match told down the middle: home events on the left, away events on the right. */
export function MatchTimeline({ events, home, away, link }: {
  events: MatchEvent[];
  home: { name: string; color: string | null };
  away: { name: string; color: string | null };
  link: (id: number | null, name: string) => ReactNode;
}) {
  return (
    <div className="ficha-timeline" style={vars({ "--left": home.color ?? "#6fa0f2", "--right": away.color ?? "#ef8b3c" })}>
      <p aria-hidden="true"><b>{home.name}</b><b>{away.name}</b></p>
      <ol>
        {events.map((e, i) => (
          <li key={i} data-kind={e.kind} data-side={e.home === null ? undefined : e.home ? "left" : "right"}>
            <time>{e.minute}</time>
            <div>
              <i aria-hidden="true" />
              <span>
                {/* The icon already says card or change; only a goal is written out. */}
                <small className={e.kind === "goal" ? undefined : "mk-hidden-text"}>{NAMES[e.kind]}{e.home !== null && <span className="mk-hidden-text"> de {e.home ? home.name : away.name}</span>}</small>
                <strong>{link(e.playerId, e.player)}</strong>
                {e.detail && <small>{e.detail}</small>}
              </span>
              {e.score && <b>{e.score}</b>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
