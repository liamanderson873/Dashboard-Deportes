/** Season these grounds belong to. A club that moves needs a new line here. */
export const GROUNDS_SEASON = 2026;
export type Ground = { name: string; city: string; founded: number };

/**
 * Where each club plays in 2026-27 and the year it was founded. The provider still sends old names and grounds
 * that are no longer used, and nothing at all for most of Segunda. Checked in December 2026 against the season
 * pages of Wikipedia in two languages; where they disagreed, against the club.
 */
const GROUNDS: Record<number, [name: string, city: string, founded: number]> = {
  // LaLiga
  77: ["San Mamés", "Bilbao", 1898], 78: ["Riyadh Air Metropolitano", "Madrid", 1903], 79: ["El Sadar", "Pamplona", 1920],
  80: ["RCDE Stadium", "Cornellà de Llobregat", 1900], 81: ["Spotify Camp Nou", "Barcelona", 1899], 82: ["Coliseum", "Getafe", 1983],
  84: ["La Rosaleda", "Málaga", 1948], 86: ["Santiago Bernabéu", "Madrid", 1902], 87: ["Estadio de Vallecas", "Madrid", 1924],
  88: ["Ciutat de València", "Valencia", 1909], 90: ["La Cartuja", "Sevilla", 1907], 92: ["Anoeta", "San Sebastián", 1909],
  94: ["La Cerámica", "Villarreal", 1923], 95: ["Mestalla", "Valencia", 1919], 263: ["Mendizorroza", "Vitoria", 1921],
  285: ["Martínez Valero", "Elche", 1923], 558: ["Abanca-Balaídos", "Vigo", 1923], 559: ["Ramón Sánchez-Pizjuán", "Sevilla", 1890],
  560: ["Abanca-Riazor", "A Coruña", 1906], 5335: ["El Sardinero", "Santander", 1913],
  // Segunda
  89: ["Mallorca Son Moix", "Palma", 1916], 250: ["José Zorrilla", "Valladolid", 1928], 275: ["Gran Canaria", "Las Palmas de Gran Canaria", 1949],
  298: ["Montilivi", "Girona", 1930], 745: ["Ontime Butarque", "Leganés", 1928], 1048: ["Carlos Tartiere", "Oviedo", 1926],
  1000001261: ["Nuevo Los Cármenes", "Granada", 1931], 1000001264: ["UD Almería Stadium", "Almería", 1989], 1000001265: ["Nuevo Arcángel", "Córdoba", 1954],
  1000001267: ["El Molinón", "Gijón", 1905], 1000001270: ["JP Financial Estadio", "Cádiz", 1910], 1000001388: ["Heliodoro Rodríguez López", "Santa Cruz de Tenerife", 1922],
  1000001395: ["Carlos Belmonte", "Albacete", 1939], 1000001397: ["Ipurua", "Eibar", 1940], 1000001398: ["SkyFi Castalia", "Castellón de la Plana", 1922],
  1000001401: ["El Plantío", "Burgos", 1985], 1000001403: ["Nuevo Pepico Amat", "Elda", 1921], 1000001458: ["Alfonso Murube", "Ceuta", 1956],
  1000001460: ["Nou Estadi d'Encamp", "Encamp", 1942], 1000001467: ["Nova Creu Alta", "Sabadell", 1903], 1000001829: ["Zubieta", "San Sebastián", 1955],
  1000003883: ["Abanca-Balaídos", "Vigo", 1927],
  // Premier League
  57: ["Emirates Stadium", "Londres", 1886], 58: ["Villa Park", "Birmingham", 1874], 61: ["Stamford Bridge", "Londres", 1905],
  62: ["Hill Dickinson Stadium", "Liverpool", 1878], 63: ["Craven Cottage", "Londres", 1879], 64: ["Anfield", "Liverpool", 1892],
  65: ["Etihad Stadium", "Mánchester", 1880], 66: ["Old Trafford", "Mánchester", 1878], 67: ["St James' Park", "Newcastle", 1892],
  71: ["Stadium of Light", "Sunderland", 1879], 73: ["Tottenham Hotspur Stadium", "Londres", 1882], 322: ["MKM Stadium", "Hull", 1904],
  341: ["Elland Road", "Leeds", 1919], 349: ["Portman Road", "Ipswich", 1878], 351: ["City Ground", "Nottingham", 1865],
  354: ["Selhurst Park", "Londres", 1905], 397: ["American Express Stadium", "Brighton", 1901], 402: ["Brentford Community Stadium", "Londres", 1889],
  1044: ["Vitality Stadium", "Bournemouth", 1899], 1076: ["Coventry Building Society Arena", "Coventry", 1883],
  // Serie A
  98: ["San Siro", "Milán", 1899], 99: ["Artemio Franchi", "Florencia", 1926], 100: ["Olimpico", "Roma", 1927],
  102: ["New Balance Arena", "Bérgamo", 1907], 103: ["Renato Dall'Ara", "Bolonia", 1909], 104: ["Unipol Domus", "Cagliari", 1920],
  107: ["Luigi Ferraris", "Génova", 1893], 108: ["San Siro", "Milán", 1908], 109: ["Allianz Stadium", "Turín", 1897],
  110: ["Olimpico", "Roma", 1900], 112: ["Ennio Tardini", "Parma", 1913], 113: ["Diego Armando Maradona", "Nápoles", 1926],
  115: ["Bluenergy Stadium", "Udine", 1896], 454: ["Pier Luigi Penzo", "Venecia", 1907], 470: ["Benito Stirpe", "Frosinone", 1906],
  471: ["Mapei Stadium", "Reggio Emilia", 1920], 586: ["Olimpico Grande Torino", "Turín", 1906], 5890: ["Via del Mare", "Lecce", 1908],
  5911: ["Brianteo", "Monza", 1912], 7397: ["Giuseppe Sinigaglia", "Como", 1907],
  // Bundesliga
  1: ["RheinEnergieStadion", "Colonia", 1948], 2: ["SNP Arena", "Sinsheim", 1899], 3: ["BayArena", "Leverkusen", 1904],
  4: ["Signal Iduna Park", "Dortmund", 1909], 5: ["Allianz Arena", "Múnich", 1900], 6: ["Veltins-Arena", "Gelsenkirchen", 1904],
  7: ["Volksparkstadion", "Hamburgo", 1887], 10: ["MHPArena", "Stuttgart", 1893], 12: ["Weserstadion", "Bremen", 1899],
  15: ["Mewa Arena", "Maguncia", 1905], 16: ["WWK Arena", "Augsburgo", 1907], 17: ["Europa-Park Stadion", "Friburgo", 1904],
  18: ["Borussia-Park", "Mönchengladbach", 1900], 19: ["Deutsche Bank Park", "Fráncfort", 1899], 28: ["An der Alten Försterei", "Berlín", 1966],
  29: ["Home Deluxe Arena", "Paderborn", 1907], 719: ["Waldstadion Kaiserlinde", "Spiesen-Elversberg", 1907], 721: ["Red Bull Arena", "Leipzig", 2009],
  // Ligue 1
  511: ["Stadium de Toulouse", "Toulouse", 1970], 512: ["Francis-Le Blé", "Brest", 1950], 516: ["CEPAC Vélodrome", "Marsella", 1899],
  519: ["Abbé-Deschamps", "Auxerre", 1905], 521: ["Decathlon Arena Pierre-Mauroy", "Villeneuve-d'Ascq", 1944], 522: ["Allianz Riviera", "Niza", 1904],
  523: ["Groupama Stadium", "Décines-Charpieu", 1950], 524: ["Parc des Princes", "París", 1970], 525: ["Stade du Moustoir", "Lorient", 1926],
  529: ["Roazhon Park", "Rennes", 1901], 531: ["Stade de l'Aube", "Troyes", 1986], 532: ["Raymond Kopa", "Angers", 1919],
  533: ["CMA CGM Océane", "El Havre", 1884], 535: ["Marie-Marvingt", "Le Mans", 1985], 546: ["Bollaert-Delelis", "Lens", 1906],
  548: ["Louis II", "Mónaco", 1924], 576: ["La Meinau", "Estrasburgo", 1906], 1045: ["Jean-Bouin", "París", 1969],
};

/** Vallecas was closed until 14 September 2026, so Rayo played its first three home matches in Leganés. */
const MOVED = [{ team: 87, until: "2026-09-16", name: "Ontime Butarque", city: "Leganés" }];

export function groundOf(team: number): Ground | null {
  const found = GROUNDS[team];
  return found ? { name: found[0], city: found[1], founded: found[2] } : null;
}
/** The ground where `team` received its rival on `date` (ISO). */
export function groundOn(team: number, date: string): Ground | null {
  const usual = groundOf(team), moved = MOVED.find((m) => m.team === team && date < m.until);
  return usual && moved ? { ...usual, name: moved.name, city: moved.city } : usual;
}
