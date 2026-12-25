import { lookOf } from "@/lib/league-look";
import { TeamCrest } from "./TeamCrest";

/** Badge of a league, beside its name. Leagues without one (the NBA) show nothing. */
export function LeagueLogo({ slug, size }: { slug: string; size: number }) {
  const { logo, word } = lookOf(slug);
  return logo ? <span className="league-logo"><TeamCrest crest={logo} tla={word.slice(0, 3)} size={size} /></span> : null;
}
