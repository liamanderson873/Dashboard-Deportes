import Link from "@/components/Link";
import { shirtName } from "@/lib/es-format";
import { vars } from "@/lib/css-vars";
import { linesOf } from "@/lib/lineup";
import { Shirt } from "./Shirt";

export type LineupPlayer = { id: number; name: string; position: string | null; number: number | string | null; href?: string };
type Team = { name: string; shirt: { color: string | null; trim: string | null }; formation: string | null; players: LineupPlayer[] };

/** Both line-ups on one pitch, each attacking towards the centre. */
export function LineupsPitch({ home, away }: { home: Team; away: Team }) {
  return (
    <div className="ficha-lineups">
      <svg viewBox="0 0 105 68" preserveAspectRatio="none" aria-hidden="true">
        <rect x=".3" y=".3" width="104.400" height="67.400" /><path d="M52.500 0v68" /><circle cx="52.500" cy="34" r="9.150" />
        <path d="M0 13.840h16.500v40.320H0M0 24.840h5.500v18.320H0M105 13.840H88.500v40.320H105M105 24.840h-5.500v18.320h5.500" />
      </svg>
      {([["home", home], ["away", away]] as const).map(([side, team]) => {
        const lines = linesOf(team.players, team.formation);
        return (
          <ul key={side} data-side={side} aria-label={`${team.name}, ${team.formation ?? "sin dibujo confirmado"}`}>
            {lines.flatMap((line, i) => line.map((p, k) => {
              const inside = <><Shirt color={i ? team.shirt.color : side === "home" ? "#e0b400" : "#6b7a8c"} trim={i ? team.shirt.trim : "#121418"} number={p.number} /><b>{shirtName(p.name)}</b></>;
              // Depth from the own goal line; left and right as each side sees them.
              const depth = 0.045 + (i / Math.max(1, lines.length - 1)) * 0.385, across = (k + 0.5) / line.length;
              return (
                <li key={p.id} style={vars({ "--u": side === "home" ? depth : 1 - depth, "--v": side === "home" ? across : 1 - across })}>
                  {p.href ? <Link href={p.href} title={p.name} aria-label={`Ver ficha de ${p.name}`}>{inside}</Link> : <span title={p.name}>{inside}</span>}
                </li>
              );
            }))}
          </ul>
        );
      })}
    </div>
  );
}
