import Link from "next/link";
import { navigationDestinations } from "@/lib/navigation";

/** Secondary destinations stay discoverable even when entering a deep link. */
export function ToolNav({ base, nba = false, current }: { base: string; nba?: boolean; current?: string }) {
  const labels = nba
    ? ["Comparar jugadores", "Mapa de jugadores", "Mi quinteto"]
    : ["Goleadores", "Comparar equipos", "Comparar jugadores", "Resultados por jornada"];
  return <nav aria-label={nba ? "Herramientas NBA" : "Herramientas de fútbol"} className="tool-nav">
    <span className="tool-nav-label">Explora más</span>
    <ul>{navigationDestinations(base, nba).filter(d => labels.includes(d.label)).map(d =>
      <li key={d.href}><Link href={d.href} title={d.description} aria-current={current === d.href ? "page" : undefined}>{d.label}<span aria-hidden="true">↗</span></Link></li>
    )}</ul>
  </nav>;
}
