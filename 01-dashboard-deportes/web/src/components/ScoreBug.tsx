import { clubStripeVars } from "@/lib/club-colors";
import { TeamCrest } from "./TeamCrest";

type BugTeam = {
  name: string;
  crest: string | null;
  tla: string | null;
  color: string | null;
};

/** One side of the bug: club stripe, crest and name (the code on phones). */
function Side({ team }: { team: BugTeam }) {
  return (
    <span className="score-bug-team" style={clubStripeVars(team.color)}>
      <i className="score-bug-chip" aria-hidden="true" />
      <TeamCrest crest={team.crest} tla={team.tla} size={20} />
      {team.tla && (
        <span className="sm:hidden" aria-hidden="true">
          {team.tla}
        </span>
      )}
      <span className={team.tla ? "sr-only sm:not-sr-only" : undefined}>
        {team.name}
      </span>
    </span>
  );
}

/**
 * Broadcast score bug: competition, both clubs with their colour stripes and
 * the score, then the match status. Without a score the status says why.
 */
export function ScoreBug({
  competition,
  home,
  away,
  score,
  status,
}: {
  competition: string;
  home: BugTeam;
  away: BugTeam;
  score: [number, number] | null;
  status: string;
}) {
  return (
    <div className="score-bug">
      <span className="score-bug-competition bg-accent text-on-accent">
        <span>{competition}</span>
      </span>
      <span className="score-bug-main bg-card">
        <span className="score-bug-line">
          <Side team={home} />
          {score ? (
            <b className="score text-[1.375rem]">
              {score[0]}–{score[1]}
            </b>
          ) : (
            <span className="text-muted">contra</span>
          )}
          <Side team={away} />
        </span>
      </span>
      <span className="score-bug-status bg-card text-muted">
        <span>{status}</span>
      </span>
    </div>
  );
}
