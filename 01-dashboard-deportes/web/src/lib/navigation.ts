export type Destination = { label: string; description: string; href: string };
/** `rail` is its name in the side menu, for what is a page or a view of its own and not a part of another. */
type Item = { label: string; description: string; path: string; rail?: string };
export type Area = {
  id: "liga" | "partidos" | "estadisticas" | "jugadores" | "modelos" | "seguimiento";
  label: string;
  /** Its opening page, beside the others of the section. */
  home: string;
  path: string;
  items: Item[];
};

/** Everything the site has, by section. The side menu and Explorar are drawn from here. */
export const FOOTBALL_AREAS: readonly Area[] = [
  { id: "liga", label: "Liga", home: "Clasificación", path: "", items: [
    { label: "Clasificación y equipos", description: "La tabla, la forma de cada equipo y su ficha", path: "" },
    { label: "Puntos, partido a partido", description: "Quién ha ido por delante en cada momento", path: "#puntos" },
    { label: "La carrera de la temporada", description: "La temporada en una espiral, para guardarla en imagen o en vídeo", path: "#carrera" },
    { label: "Comparar equipos", description: "Dos equipos frente a frente y sus enfrentamientos", path: "/comparar", rail: "Comparar equipos" },
  ] },
  { id: "partidos", label: "Partidos", home: "Calendario", path: "/partidos", items: [
    { label: "Calendario y resultados", description: "El próximo partido y todos los de la temporada", path: "/partidos#calendario" },
    { label: "Tu quiniela", description: "Elige quién gana y compárate con el modelo", path: "/partidos#quiniela" },
    { label: "La jornada a la vez", description: "Todos los partidos de una jornada con el mismo reloj", path: "/partidos#jornada" },
    { label: "Repetición de partidos", description: "Los últimos resultados, remate a remate", path: "/partidos#repeticion" },
    { label: "Quién ha ganado a quién", description: "Todos los cruces entre los equipos de la liga", path: "/partidos#duelos" },
    { label: "Resultados por jornada", description: "Recorre los resultados de cada jornada", path: "/resultados", rail: "Por jornada" },
  ] },
  { id: "estadisticas", label: "Estadísticas", home: "Rankings", path: "/estadisticas", items: [
    { label: "Rankings", description: "Goles, asistencias, xG y tarjetas, de jugadores y equipos", path: "/estadisticas#ranking" },
    { label: "Lupa de tiros", description: "Cuántos entran desde cada punto del campo", path: "/estadisticas#lupa" },
    { label: "Cruza dos estadísticas", description: "Elige los ejes y mira quién destaca en cada cosa", path: "/estadisticas#cruce" },
    { label: "Cuándo caen los goles", description: "Un reloj con todos los goles de la liga, minuto a minuto", path: "/estadisticas#reloj" },
  ] },
  { id: "jugadores", label: "Jugadores", home: "Explorar", path: "/jugadores", items: [
    { label: "Explorar jugadores", description: "Filtra por equipo, puesto, edad y minutos", path: "/jugadores#buscador" },
    { label: "Cromos de la temporada", description: "Los primeros de cada estadística", path: "/jugadores#cromos" },
    { label: "De dónde vienen", description: "Los países de los jugadores de la liga", path: "/jugadores#origenes" },
    { label: "Comparar jugadores", description: "Rendimiento total o por 90 minutos", path: "/jugadores?tab=comparar", rail: "Comparar jugadores" },
    { label: "Álbum de cromos", description: "Cada jugador, con sus tiros por detrás", path: "/jugadores?vista=album", rail: "Álbum de cromos" },
  ] },
  { id: "modelos", label: "Laboratorio", home: "Simulación", path: "/modelos", items: [
    { label: "Simulación de la liga", description: "Dónde puede acabar cada equipo", path: "/modelos" },
    { label: "¿Y si pasa esto?", description: "Fija resultados y vuelve a jugar la liga", path: "/modelos#y-si" },
    { label: "Pronósticos", description: "Probabilidades de los próximos partidos", path: "/modelos?ver=fixtures", rail: "Pronósticos" },
    { label: "Historial de aciertos", description: "Lo que dijo el modelo y lo que pasó", path: "/modelos?ver=history", rail: "Historial" },
    { label: "Cómo funcionan los modelos", description: "Qué usan y cuánto se equivocan", path: "/modelos?ver=evidence" },
  ] },
  { id: "seguimiento", label: "Mi espacio", home: "Seguimiento", path: "/seguimiento", items: [
    { label: "Seguimiento", description: "Tus equipos y jugadores favoritos", path: "/seguimiento" },
    { label: "Mi once", description: "Construye tu alineación", path: "/mi-once", rail: "Mi once" },
  ] },
];

export const NBA_AREAS: readonly Area[] = [
  { id: "liga", label: "Liga", home: "Clasificación", path: "", items: [
    { label: "Clasificación y equipos", description: "Conferencias, balance y estadísticas de equipo", path: "" },
    { label: "Tira tú", description: "Diez tiros con el acierto real de cada zona", path: "#tira" },
  ] },
  { id: "partidos", label: "Partidos", home: "Calendario", path: "/partidos", items: [
    { label: "Calendario y partidos", description: "Resultados y centro de cada encuentro", path: "/partidos" },
  ] },
  { id: "jugadores", label: "Jugadores", home: "Explorar", path: "/jugadores", items: [
    { label: "Explorar jugadores", description: "Busca un jugador y abre su ficha", path: "/jugadores" },
    { label: "Comparar jugadores", description: "Dos jugadores, estadística a estadística", path: "/jugadores?tab=compare", rail: "Comparar jugadores" },
    { label: "Mapa de jugadores", description: "Cruza dos estadísticas y mira quién destaca", path: "/jugadores?tab=chart", rail: "Mapa de jugadores" },
  ] },
  { id: "modelos", label: "Simulador", home: "Simulador", path: "/modelos", items: [
    { label: "Simulador y modelos", description: "Playoffs, NBA Cup y probabilidades", path: "/modelos" },
  ] },
  { id: "seguimiento", label: "Mi NBA", home: "Seguimiento", path: "/seguimiento", items: [
    { label: "Seguimiento", description: "Tus equipos y jugadores favoritos", path: "/seguimiento" },
    { label: "Mi quinteto", description: "Construye tu alineación NBA", path: "/quinteto", rail: "Mi quinteto" },
  ] },
];

/** The pages that hang from a section, for the menus. */
export const areaPlaces = (area: Area, base: string) =>
  area.items.flatMap((item) => (item.rail ? [{ label: item.rail, href: base + item.path }] : []));

/** The section a page belongs to: its own, or the one it hangs from. */
export function areaOf(areas: readonly Area[], pathname: string): Area["id"] {
  const page = pathname.split("/").slice(3, 4)[0] ?? "";
  if (page === "jugador") return "jugadores";
  if (page === "partido") return "partidos";
  return areas.find((area) => page && [area.path, ...area.items.map((item) => item.path)].some((path) => path.split(/[?#]/)[0] === `/${page}`))?.id ?? "liga";
}

export function navigationGroups(base: string, nba: boolean): { label: string; items: Destination[] }[] {
  return [
    ...(nba ? NBA_AREAS : FOOTBALL_AREAS).map(({ label, items }) => ({
      label, items: items.map((item) => ({ label: item.label, description: item.description, href: base + item.path })),
    })),
    { label: "Marcador", items: [
      { label: "Presentación", description: "El estadio, los tiros de la temporada y un partido en 3D", href: "/" },
      { label: "Estado de los datos", description: "Fechas, cobertura y modelos de ambas competiciones", href: "/estado" },
      { label: "Sobre el proyecto", description: "De dónde salen los datos y cómo está hecho", href: "/acerca" },
    ] },
  ];
}

export function navigationContext(pathname: string, nba: boolean) {
  const match = pathname.match(
    nba ? /^\/nba\/(\d{4})(?:\/|$)/ : /^\/(pd|sd|pl|bl1|sa|fl1)\/(\d{4})(?:\/|$)/,
  );
  return match
    ? nba
      ? `/nba/${match[1]}`
      : `/${match[1]}/${match[2]}`
    : nba
      ? "/nba/2026"
      : "/pd/2026";
}
