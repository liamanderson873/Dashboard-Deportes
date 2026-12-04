import currentZones from "./football-zones-current.json";

/** These are table bands, not guarantees that a team will qualify for a tournament. */
const definitions = {
  cl: { label: "Champions League", color: "#1d4ed8" },
  clq: { label: "Previa de Champions League", color: "#0369a1" },
  el: { label: "Europa League", color: "#b45309" },
  uecl: { label: "Previa de Conference League", color: "#15803d" },
  promo: { label: "Ascenso directo", color: "#047857" },
  playoff: { label: "Playoff de ascenso", color: "#7e22ce" },
  relq: { label: "Promoción de permanencia", color: "#92400e" },
  rel: { label: "Descenso directo", color: "#b91c1c" },
} as const;

export type FootballZoneKey = keyof typeof definitions;
export type FootballZone = {
  key: FootballZoneKey;
  label: string;
  color: string;
  from: number;
  to: number;
  type: "qualification" | "promotion" | "relegation";
  /** Original label retained for traceability when the provider changes its wording. */
  sourceLabel: string;
};

type SourceZone = { key: string; label: string; type: string; from: number; to: number };
const competitions = currentZones.competitions as Record<string, { teams: number; zones: SourceZone[] }>;

export const FOOTBALL_ZONE_SOURCE = currentZones.source;
export const FOOTBALL_ZONES_RETRIEVED_AT = currentZones.retrievedAt;
export const FOOTBALL_ZONE_NOTE = "Zonas publicadas por BSD para 2026–27. Las plazas europeas pueden variar por los campeones de copa y las plazas adicionales de UEFA; no garantizan la clasificación definitiva.";
export const FOOTBALL_ZONE_ARCHIVE_NOTE = "No hay zonas verificadas para esta temporada del archivo; no se aplican las reglas actuales a una clasificación histórica.";

/** Only use the verified season and complete league size, never transplant modern bands into the archive. */
export function footballZones(slug: string, season: number, total: number): FootballZone[] {
  const competition = competitions[slug.toUpperCase()];
  if (season !== currentZones.season || !competition || total !== competition.teams) return [];
  return competition.zones.flatMap(zone => {
    if (!(zone.key in definitions)
      || !Number.isInteger(zone.from) || !Number.isInteger(zone.to)
      || zone.from < 1 || zone.to < zone.from || zone.to > total
      || !["qualification", "promotion", "relegation"].includes(zone.type)) return [];
    const key = zone.key as FootballZoneKey;
    return [{ key, ...definitions[key], from: zone.from, to: zone.to,
      type: zone.type as FootballZone["type"], sourceLabel: zone.label }];
  });
}

/** Shared by actual and projected standings; neutral positions deliberately return null. */
export function footballZoneFor(position: number, total: number, slug: string, season: number): FootballZone | null {
  if (!Number.isInteger(position) || position < 1 || position > total) return null;
  return footballZones(slug, season, total).find(zone => position >= zone.from && position <= zone.to) ?? null;
}
