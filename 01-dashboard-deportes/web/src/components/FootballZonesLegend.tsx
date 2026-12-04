import type { CSSProperties } from "react";
import { footballZones } from "@/lib/football-zones";
import "./FootballZonesLegend.css";

/** The same seasonal bands explain both the actual table and the projection. */
export function FootballZonesLegend({ slug, season, total, projected = false }: {
  slug: string; season?: number; total: number; projected?: boolean;
}) {
  const zones=season == null ? [] : footballZones(slug,season,total);
  if (!zones.length) return <p className="mt-3 text-xs text-muted">No hay zonas verificadas para esta temporada y competición.</p>;
  const european=zones.some(zone=>["cl","clq","el","uecl"].includes(zone.key));
  return <section className="football-zones-legend bg-card" aria-label={projected ? "Zonas de la clasificación proyectada" : "Zonas de clasificación"}>
    <ul className="football-zones-list">{zones.map(zone=><li key={zone.key} style={{"--football-zone-color":zone.color} as CSSProperties}>
      <span className="football-zone-swatch" aria-hidden="true" />
      <span>{zone.label} <span className="football-zone-range">({zone.from === zone.to ? `${zone.from}.º` : `${zone.from}.º–${zone.to}.º`})</span></span>
    </li>)}</ul>
    <p>{projected ? "Los colores señalan la zona de la posición proyectada, no una clasificación asegurada. " : ""}
      {european ? "Plazas orientativas según las zonas actuales del proveedor: pueden cambiar por las copas, los campeones europeos y las plazas adicionales de UEFA (EPS)." : "Las plazas de playoff no equivalen a ascender ni a descender; las eliminatorias deciden el resultado."}
    </p>
  </section>;
}
