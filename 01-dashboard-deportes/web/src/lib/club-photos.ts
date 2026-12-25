import { ADDITIONAL_CLUB_PHOTOS } from "./club-photos-additional";

export type ClubPhotoMode = "season" | "iconic";

/** Editorial metadata belongs to the image, never to the season being viewed. */
export type ClubPhoto = {
  id: string;
  teamId: number;
  mode: ClubPhotoMode;
  season: number | null;
  /** Players the caption names, for their own pages. */
  players?: number[];
  src: string;
  width: number;
  height: number;
  title: string;
  date: string;
  author: string;
  source: string;
  license?: string;
  position: string;
  mobilePosition?: string;
  qualityException?: string;
};

export const CLUB_PHOTOS: readonly ClubPhoto[] = [
  ...ADDITIONAL_CLUB_PHOTOS,
  {
    id: "madrid-decima-2014", teamId: 86, mode: "iconic", season: 2013,
    src: "/photos/clubs/madrid-decima-2014.jpg", width: 1920, height: 1080,
    title: "La Décima, una noche para la historia", date: "24 de mayo de 2014",
    author: "Real Madrid, archivo oficial",
    source: "https://www.realmadrid.com/es-ES/noticias/club/actualidad/la-decima-cumple-doce-anos-24-05-2026",
    position: "57% 35%", mobilePosition: "55% 35%",
  },
  {
    id: "betis-joaquin-2022", teamId: 90, mode: "iconic", season: 2021,
    src: "/photos/clubs/betis-joaquin-2022.jpg", width: 1920, height: 1080,
    title: "Joaquín y la Copa del Rey", date: "23 de abril de 2022",
    author: "Getty Images, fotografía publicada por GOAL",
    source: "https://www.goal.com/jp/ニュース/betis-joaquin-liga-20220424/blt15ad2ec582f1b1c1",
    position: "57% 40%", mobilePosition: "53% 35%",
  },
  {
    id: "barca-actual-2026", teamId: 81, mode: "season", season: 2026, players: [747, 745],
    src: "/photos/clubs/barca-actual-2026.jpg", width: 7597, height: 5065,
    title: "Raphinha y Lamine celebran en Riazor", date: "29 de noviembre de 2026",
    author: "FC Barcelona, galería oficial",
    source: "https://www.fcbarcelona.com/en/football/first-team/news/4616231/deportivo-1-5-fc-barcelona-five-goals-and-five-points-clear",
    position: "65% 40%", mobilePosition: "65% 35%",
  },
  {
    id: "madrid-actual-2026", teamId: 86, mode: "season", season: 2026,
    src: "/photos/clubs/madrid-actual-2026.jpg", width: 1920, height: 1080,
    title: "Celebración del Real Madrid ante el PSV", date: "25 de noviembre de 2026",
    author: "Real Madrid, fotografía oficial",
    source: "https://www.realmadrid.com/es-ES/noticias/futbol/primer-equipo/actualidad/diez-victorias-consecutivas-25-11-2026",
    position: "55% 40%", mobilePosition: "58% 40%",
  },
  {
    id: "betis-actual-2026", teamId: 90, mode: "season", season: 2026,
    src: "/photos/clubs/betis-actual-2026.webp", width: 1920, height: 1080,
    title: "El Betis celebra en Bratislava", date: "24 de noviembre de 2026",
    author: "Real Betis Balompié, fotografía oficial",
    source: "https://www.realbetisbalompie.es/noticias/noticias/el-real-betis-vence-en-bratislava-0-2-32888",
    position: "55% 30%", mobilePosition: "55% 30%",
  },
  {
    id: "racing-pablo-2026", teamId: 5335, mode: "season", season: 2026, players: [1575],
    src: "/photos/clubs/racing-pablo-2026.webp", width: 2560, height: 1440,
    title: "Pablo García celebra ante el Levante", date: "27 de noviembre de 2026",
    author: "Real Racing Club, galería oficial",
    source: "https://www.realracingclub.es/noticias/remontada-tres-victorias-seguidas-y-20-puntos-1-3",
    position: "50% 0%", mobilePosition: "51% 0%",
  },
  {
    id: "racing-equipo-levante-2026", teamId: 5335, mode: "season", season: 2026,
    src: "/photos/clubs/racing-equipo-levante-2026.webp", width: 2560, height: 1440,
    title: "El Racing celebra la remontada ante el Levante", date: "27 de noviembre de 2026",
    author: "Real Racing Club, galería oficial",
    source: "https://www.realracingclub.es/noticias/remontada-tres-victorias-seguidas-y-20-puntos-1-3",
    position: "50% 45%", mobilePosition: "52% 42%",
  },
  {
    id: "racing-duo", teamId: 5335, mode: "iconic", season: null,
    src: "/photos/clubs/racing-duo.jpg", width: 1200, height: 1632,
    title: "Munitis y Žigić, el Dúo Sacapuntos", date: "Archivo publicado en 2009",
    author: "Archivo de EL PAÍS",
    source: "https://elpais.com/diario/2009/02/07/deportes/1233961208_850215.html",
    position: "50% 0%", mobilePosition: "50% 0%",
  },
  {
    id: "barca-messi-2011", teamId: 81, mode: "iconic", season: 2010,
    src: "/photos/clubs/barca-messi-2011.jpg", width: 3008, height: 2000,
    title: "Messi ante el Arsenal en el Camp Nou", date: "8 de marzo de 2011",
    author: "m.caimary, Wikimedia Commons",
    source: "https://commons.wikimedia.org/wiki/File:Messi_ball.jpg",
    license: "https://creativecommons.org/licenses/by/2.0/",
    position: "61% 45%", mobilePosition: "58% 45%",
  },
];

export function clubPhotoOptions(teamId: number, season: number, mode: ClubPhotoMode): ClubPhoto[] {
  // The editorial collection belongs to the current campaign, not archived squads.
  const editorialSeason = Math.max(...CLUB_PHOTOS.filter(p => p.mode === "season").map(p => p.season ?? 0));
  if (season !== editorialSeason) return [];
  return CLUB_PHOTOS.filter((photo) => photo.teamId === teamId && (
    mode === "iconic" ? photo.mode === "iconic" : photo.mode === "season" && photo.season === season
  ));
}
