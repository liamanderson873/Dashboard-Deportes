import Link from "@/components/Link";
import { shirtName } from "@/lib/es-format";
import { nbaValue, type NbaPlayer } from "@/lib/nba";
import { vars } from "@/lib/css-vars";

const LINES = [["reb", "Rebotes"], ["ast", "Asistencias"], ["min", "Minutos"]] as const;

/** The five with most minutes, presented the way an arena does before the tip-off. */
export function NbaFive({ players, base }: { players: NbaPlayer[]; base: string }) {
  return (
    <ul className="ficha-five">
      {players.map((p, i) => (
        <li key={p.id} style={vars({ "--i": i })}>
          <Link href={`${base}/jugador/${p.id}`} aria-label={`Ver ficha de ${p.name}`}>
            <span>{p.position ?? "—"}</span>
            <b>{shirtName(p.name)}</b>
            <strong>{nbaValue(p.metrics, "pts")}<small>puntos</small></strong>
            <dl>{LINES.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{nbaValue(p.metrics, key)}</dd></div>)}</dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
