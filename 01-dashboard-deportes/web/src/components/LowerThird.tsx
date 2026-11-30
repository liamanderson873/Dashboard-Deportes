import { clubStripeVars } from "@/lib/club-colors";
import { TeamCrest } from "./TeamCrest";

/**
 * Broadcast lower third: a white plate with the club stripe, the crest, a
 * title and two or three figures, each under its label.
 */
export function LowerThird({
  crest,
  tla,
  title,
  color,
  figures,
}: {
  crest: string | null;
  tla: string | null;
  title: string;
  color: string | null;
  figures: { label: string; value: string }[];
}) {
  return (
    <div className="rotulo lower-third" style={clubStripeVars(color)}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          <TeamCrest crest={crest} tla={tla} size={36} />
          <p className="display min-w-0 break-words text-xl text-fg">
            {title}
          </p>
        </div>
        <dl className="m-0 flex flex-wrap gap-x-6 gap-y-2">
          {figures.map((f) => (
            <div key={f.label} className="flex flex-col-reverse">
              <dt className="text-xs text-muted">{f.label}</dt>
              <dd className="score m-0 text-xl text-fg">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
