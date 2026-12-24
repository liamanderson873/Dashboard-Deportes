export type Destination = { label: string; description: string; href: string };

export function navigationDestinations(
  base: string,
  nba: boolean,
): Destination[] {
  const destinations = nba
    ? [
        [
          "Clasificación y equipos",
          "Conferencias, balance y estadísticas de equipo",
          "",
        ],
        ["Tira tú", "Diez tiros con el acierto real de cada zona", "#tira"],
        [
          "Calendario y partidos",
          "Resultados y centro de cada encuentro",
          "/partidos",
        ],
        [
          "Explorar jugadores",
          "Busca un jugador y abre su ficha",
          "/jugadores",
        ],
        [
          "Comparar jugadores",
          "Dos jugadores, estadística a estadística",
          "/jugadores?tab=compare",
        ],
        [
          "Mapa de jugadores",
          "Cruza métricas y descubre quién destaca",
          "/jugadores?tab=chart",
        ],
        [
          "Simulador y modelos",
          "Playoffs, NBA Cup y probabilidades",
          "/modelos",
        ],
        ["Seguimiento", "Tus equipos y jugadores favoritos", "/seguimiento"],
        ["Mi quinteto", "Construye tu alineación NBA", "/quinteto"],
      ].map(([label, description, path]) => ({
        label,
        description,
        href: base + path,
      }))
    : [
        ["Clasificación y equipos", "La liga y las fichas de sus equipos", ""],
        [
          "Calendario y partidos",
          "Próximos encuentros y centros de partido",
          "/partidos",
        ],
        ["Tu quiniela", "Elige quién gana y compárate con el modelo", "/partidos#quiniela"],
        ["Repetición de partidos", "Los últimos resultados, remate a remate", "/partidos#repeticion"],
        [
          "Resultados por jornada",
          "Recorre los resultados de cada jornada",
          "/resultados",
        ],
        ["Laboratorio de fútbol", "Modelos de remates, xG y simulación de liga", "/modelos"],
        ["¿Y si pasa esto?", "Fija resultados y vuelve a jugar la liga", "/modelos#y-si"],
        ["Lupa de tiros", "Cuántos entran desde cada punto del campo", "/estadisticas#lupa"],
        ["Estadísticas", "Rankings de goles, asistencias, xG, tarjetas y equipos", "/estadisticas"],
        [
          "Comparar equipos",
          "Estadísticas de dos equipos frente a frente",
          "/comparar",
        ],
        [
          "Explorar jugadores",
          "Busca un jugador y consulta su rendimiento",
          "/jugadores",
        ],
        ["Álbum de cromos", "Cada jugador, con sus tiros por detrás", "/jugadores?vista=album"],
        [
          "Comparar jugadores",
          "Compara rendimiento total o por 90 minutos",
          "/jugadores?tab=comparar",
        ],
        ["Seguimiento", "Tus equipos y jugadores favoritos", "/seguimiento"],
        ["Mi once", "Construye tu alineación de fútbol", "/mi-once"],
      ].map(([label, description, path]) => ({
        label,
        description,
        href: base + path,
      }));
  return [{ label: "Presentación", description: "El estadio, los tiros de la temporada y un partido en 3D", href: "/" }, ...destinations, { label: "Estado de los datos", description: "Fechas, cobertura y modelos de ambas competiciones", href: "/estado" }];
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
