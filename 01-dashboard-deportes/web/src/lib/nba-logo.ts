import logos from "./team-logos.json";

const nba = logos.nba as Record<string, { src: string }>;
export const nbaLogoSrc = (id: number): string | null => nba[String(id)]?.src ?? null;
