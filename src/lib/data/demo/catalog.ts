/**
 * Demo catalogue. Every competition, club, stadium and person here is fictional and exists only
 * to show the interface at full density. Replace with the real catalogue from Supabase.
 */
import type { Competition, Crest, Team } from "@/lib/contracts";

export const SEASON = "2026/27";

type LeagueDef = Competition & {
  /** day offsets (0 = Monday of the round's week) for the six matches of a round */
  matchDays: number[];
  kickoffs: string[];
  baseGoals: number;
  homeAdvantage: number;
  names: { first: string[]; last: string[]; nationality: string };
};

export const LEAGUES: LeagueDef[] = [
  {
    id: "liga-nacional",
    name: "Liga Nacional",
    shortName: "Nacional",
    country: "Brasil",
    season: SEASON,
    teamsCount: 12,
    roundsCount: 22,
    coverage: { xg: true, possession: true, lineups: true, playerRatings: true },
    matchDays: [2, 2, 5, 6, 6, 6],
    kickoffs: ["19:30", "21:30", "18:30", "16:00", "18:30", "20:00"],
    baseGoals: 2.45,
    homeAdvantage: 1.18,
    names: {
      first: ["Caio", "Rafael", "Thiago", "Lucas", "Matheus", "Gabriel", "Vinícius", "Pedro", "Davi", "Renan", "Igor", "Bruno", "Diego", "Henrique", "Wesley", "Alan", "Júlio", "Otávio", "Murilo", "Fábio", "Leandro", "Samuel"],
      last: ["Moraes", "Teixeira", "Barros", "Cardoso", "Nogueira", "Pacheco", "Rezende", "Fontes", "Aragão", "Siqueira", "Brandão", "Quintela", "Valadares", "Lacerda", "Peixoto", "Damasceno", "Bittencourt", "Amaral", "Coutinho", "Prado"],
      nationality: "Brasil",
    },
  },
  {
    id: "liga-atlantica",
    name: "Liga Atlântica",
    shortName: "Atlântica",
    country: "Península Ibérica",
    season: SEASON,
    teamsCount: 12,
    roundsCount: 22,
    coverage: { xg: true, possession: true, lineups: true, playerRatings: true },
    matchDays: [4, 5, 5, 6, 6, 7],
    kickoffs: ["16:30", "13:00", "17:30", "14:00", "17:00", "16:45"],
    baseGoals: 2.6,
    homeAdvantage: 1.15,
    names: {
      first: ["Tiago", "Rúben", "Gonçalo", "Nuno", "Álvaro", "Iker", "Sergio", "Pablo", "Duarte", "Martim", "Unai", "Hugo", "Raúl", "Afonso", "Mário", "Adrián", "Íñigo", "Rodrigo", "Xabier", "Tomás"],
      last: ["Sampaio", "Carvalhal", "Medina", "Arrieta", "Valente", "Esteves", "Lozano", "Pinheiro", "Goikoetxea", "Seixas", "Navarro", "Bastos", "Iglesias", "Matos", "Ureña", "Calado", "Olmedo", "Ferraz"],
      nationality: "Portugal",
    },
  },
  {
    id: "premier-insular",
    name: "Premier Insular",
    shortName: "Insular",
    country: "Ilhas Britânicas",
    season: SEASON,
    teamsCount: 12,
    roundsCount: 22,
    coverage: { xg: true, possession: true, lineups: true, playerRatings: false },
    matchDays: [1, 2, 2, 5, 5, 5],
    kickoffs: ["16:45", "16:30", "17:00", "09:30", "12:00", "14:30"],
    baseGoals: 2.8,
    homeAdvantage: 1.12,
    names: {
      first: ["Callum", "Harry", "Owen", "Rhys", "Declan", "Lewis", "Jamie", "Connor", "Ethan", "Kieran", "Alfie", "Morgan", "Reece", "Toby", "Finn", "Ewan", "Jordan", "Nathan"],
      last: ["Whitlock", "Ashworth", "Pembridge", "Hollis", "Garnett", "Moorcroft", "Fairley", "Brennan", "Thackeray", "Coldwell", "Haldane", "Prestwick", "Rowntree", "Kilbride", "Sefton", "Hargreave"],
      nationality: "Inglaterra",
    },
  },
  {
    id: "liga-continental",
    name: "Liga Continental",
    shortName: "Continental",
    country: "América do Sul",
    season: SEASON,
    teamsCount: 12,
    roundsCount: 22,
    // This feed has no xG, no possession and no lineups: the interface must say so, not show zeros.
    coverage: { xg: false, possession: false, lineups: false, playerRatings: false },
    matchDays: [1, 2, 2, 3, 3, 3],
    kickoffs: ["21:30", "19:00", "21:30", "19:00", "20:00", "21:30"],
    baseGoals: 2.35,
    homeAdvantage: 1.24,
    names: {
      first: ["Matías", "Facundo", "Joaquín", "Santiago", "Nicolás", "Agustín", "Bautista", "Emiliano", "Franco", "Cristian", "Julián", "Brayan", "Kevin", "Esteban", "Gonzalo", "Ramiro", "Thiago", "Ignacio"],
      last: ["Quiroga", "Benítez", "Villalba", "Ocampo", "Saravia", "Ledesma", "Aranda", "Correa", "Mansilla", "Bustos", "Etchegaray", "Montiel", "Zárate", "Paredes", "Riquelme", "Sosa", "Cabral"],
      nationality: "Argentina",
    },
  },
];

type TeamDef = [name: string, short: string, code: string, city: string, stadium: string, capacity: number, founded: number, crest: Crest];

const c = (shape: Crest["shape"], pattern: Crest["pattern"], primary: string, secondary: string, ink = "#ffffff"): Crest => ({
  shape,
  pattern,
  primary,
  secondary,
  ink,
});

const TEAM_DEFS: Record<string, TeamDef[]> = {
  "liga-nacional": [
    ["Atlético Serrano", "Serrano", "ASE", "Nova Friburgo", "Estádio da Serra", 28400, 1921, c("shield", "stripes", "#1f5d3a", "#f2efe6")],
    ["Litoral Futebol Clube", "Litoral", "LIT", "Vitória", "Arena Litoral", 34200, 1936, c("round", "hoops", "#1d4f91", "#f4c542")],
    ["Real Cerrado", "Cerrado", "RCE", "Brasília", "Estádio Planalto Central", 45100, 1974, c("classic", "half", "#c8541b", "#2a2522")],
    ["União Ribeirinha", "Ribeirinha", "URI", "Manaus", "Arena Ribeirinha", 39800, 1958, c("shield", "sash", "#0f6e74", "#f2f2ec")],
    ["Sertão Esporte Clube", "Sertão", "SEC", "Petrolina", "Estádio do Velho Chico", 22600, 1949, c("diamond", "plain", "#a3262a", "#f1d9a8")],
    ["Força Paulistana", "Paulistana", "FPA", "São Paulo", "Arena Tietê", 52300, 1912, c("shield", "chevron", "#111316", "#d8d8d8")],
    ["Baía Azul Sport Club", "Baía Azul", "BAZ", "Salvador", "Estádio Baía Azul", 41700, 1930, c("round", "stripes", "#1867b5", "#ffffff")],
    ["Pampa Futebol Clube", "Pampa", "PAM", "Pelotas", "Estádio do Pampa", 19800, 1908, c("classic", "hoops", "#6b2a3a", "#e7d7b4")],
    ["Horizonte Esporte Clube", "Horizonte", "HOR", "Belo Horizonte", "Arena Horizonte", 48900, 1927, c("shield", "half", "#2c2f6b", "#e9e5d9")],
    ["Araucária Futebol Clube", "Araucária", "ARA", "Curitiba", "Estádio das Araucárias", 31500, 1915, c("diamond", "sash", "#2f6b2a", "#f0e3c2")],
    ["Maré Alta Esporte Clube", "Maré Alta", "MAR", "Fortaleza", "Arena Maré", 36600, 1944, c("round", "chevron", "#0e4d6e", "#e0574b")],
    ["Vale Verde Futebol Clube", "Vale Verde", "VVE", "Joinville", "Estádio Vale Verde", 20400, 1962, c("shield", "plain", "#3f7d4e", "#f3f1e8")],
  ],
  "liga-atlantica": [
    ["Ribeira Futebol Clube", "Ribeira", "RIB", "Porto", "Estádio da Ribeira", 42100, 1906, c("shield", "stripes", "#1b3f8f", "#ffffff")],
    ["Atlético Tejo", "Tejo", "TEJ", "Lisboa", "Estádio do Tejo", 50200, 1904, c("round", "half", "#b3202c", "#f4f1ea")],
    ["Desportivo Minho", "Minho", "MIN", "Braga", "Estádio do Minho", 30100, 1921, c("classic", "plain", "#8c1d2f", "#f2f2f2")],
    ["União Algarvia", "Algarvia", "UAL", "Faro", "Estádio do Sotavento", 18900, 1948, c("diamond", "hoops", "#e08a1e", "#1f2a44")],
    ["Mondego Futebol Clube", "Mondego", "MON", "Coimbra", "Estádio do Mondego", 23800, 1887, c("shield", "sash", "#1d1d1f", "#f0f0f0")],
    ["Real Alentejo", "Alentejo", "RAL", "Évora", "Estádio da Planície", 16300, 1931, c("round", "chevron", "#6a4a1f", "#f1e2c2")],
    ["Deportivo Galaico", "Galaico", "GAL", "Vigo", "Estadio de las Rías", 29700, 1923, c("shield", "half", "#6fa8dc", "#ffffff", "#0c2340")],
    ["Atlántico Club de Fútbol", "Atlántico", "ATL", "Cádis", "Estadio del Estrecho", 25400, 1910, c("classic", "stripes", "#f1c232", "#1a3f73", "#1a3f73")],
    ["Club Deportivo Cantábrico", "Cantábrico", "CAN", "Santander", "Estadio de la Bahía", 22900, 1913, c("diamond", "plain", "#2d6a4f", "#ffffff")],
    ["Navarra Unión", "Navarra", "NAV", "Pamplona", "Estadio del Arga", 23500, 1920, c("shield", "hoops", "#a61c3c", "#0f1d33")],
    ["Club de Fútbol Guadalquivir", "Guadalquivir", "GUA", "Sevilha", "Estadio de la Ribera", 43200, 1909, c("round", "sash", "#ffffff", "#c0392b", "#c0392b")],
    ["Albufera Club de Fútbol", "Albufera", "ALB", "Valência", "Estadio de la Huerta", 37300, 1919, c("classic", "chevron", "#f39c12", "#111111", "#111111")],
  ],
  "premier-insular": [
    ["Thameside Football Club", "Thameside", "THA", "Londres", "Riverside Park", 41200, 1886, c("shield", "plain", "#7a1f2b", "#e8c872")],
    ["Mersey Athletic", "Mersey", "MER", "Liverpool", "Dockside Road", 38500, 1892, c("round", "stripes", "#c8102e", "#ffffff")],
    ["Pennine United", "Pennine", "PEN", "Leeds", "Moorland Stadium", 36400, 1904, c("classic", "half", "#f4f4f4", "#1d4ea0", "#1d4ea0")],
    ["Severn Albion", "Severn", "SEV", "Bristol", "Ashgate", 27100, 1897, c("diamond", "hoops", "#1c6b3b", "#ffffff")],
    ["Clydeside Football Club", "Clydeside", "CLY", "Glasgow", "Shipyard Park", 51000, 1873, c("shield", "hoops", "#0b7a4b", "#ffffff")],
    ["Fenland Town", "Fenland", "FEN", "Cambridge", "The Levels", 15800, 1912, c("round", "plain", "#e3a21a", "#1a1a1a", "#1a1a1a")],
    ["Tyne Athletic", "Tyne", "TYN", "Newcastle", "Quayside Ground", 45300, 1881, c("classic", "stripes", "#111111", "#ffffff")],
    ["Cotswold City", "Cotswold", "COT", "Gloucester", "Limestone Park", 19400, 1899, c("shield", "chevron", "#5b3a8c", "#f2e9d8")],
    ["Humber Wanderers", "Humber", "HUM", "Hull", "Estuary Road", 24800, 1904, c("diamond", "sash", "#e86a1c", "#111111")],
    ["Solent Football Club", "Solent", "SOL", "Southampton", "Harbour Lane", 31200, 1885, c("round", "half", "#d71920", "#ffffff")],
    ["Medway Borough", "Medway", "MED", "Kent", "Chalk Hill", 14300, 1919, c("shield", "stripes", "#24477d", "#f6d55c")],
    ["Peak Rangers", "Peak", "PEA", "Sheffield", "Forge Park", 33900, 1867, c("classic", "plain", "#3b3b3b", "#d4a017")],
  ],
  "liga-continental": [
    ["Andino Fútbol Club", "Andino", "AND", "Quito", "Estadio Pichincha", 35100, 1955, c("shield", "chevron", "#0d47a1", "#ffd54f")],
    ["Club Pampero", "Pampero", "PMP", "Buenos Aires", "Estadio del Pampero", 54200, 1905, c("round", "half", "#13294b", "#f5c400")],
    ["Rioplatense", "Rioplatense", "RIO", "Montevidéu", "Parque del Plata", 30800, 1899, c("classic", "stripes", "#6cace4", "#ffffff", "#0b2545")],
    ["Atlético Altiplano", "Altiplano", "ALT", "La Paz", "Estadio de la Altura", 41000, 1926, c("diamond", "plain", "#9b1c1c", "#f5e6c8")],
    ["Deportivo Caribe", "Caribe", "CAR", "Barranquilla", "Estadio Bahía", 46300, 1938, c("shield", "stripes", "#c8102e", "#0033a0")],
    ["Club Chaco", "Chaco", "CHA", "Assunção", "Estadio del Chaco", 28200, 1912, c("round", "hoops", "#1b5e20", "#ffffff")],
    ["Pacífico Sporting Club", "Pacífico", "PAC", "Lima", "Estadio Costanera", 39600, 1932, c("classic", "sash", "#ffffff", "#c62828", "#c62828")],
    ["Patagonia Fútbol Club", "Patagonia", "PAT", "Neuquén", "Estadio del Viento", 21500, 1961, c("shield", "plain", "#37474f", "#b0bec5")],
    ["Orinoco Fútbol Club", "Orinoco", "ORI", "Ciudad Guayana", "Estadio del Delta", 24100, 1970, c("diamond", "chevron", "#e65100", "#1a237e")],
    ["Club Atacama", "Atacama", "ATA", "Antofagasta", "Estadio del Desierto", 22700, 1947, c("round", "plain", "#bf8f00", "#2b1d0e", "#2b1d0e")],
    ["Llanos Fútbol Club", "Llanos", "LLA", "Villavicencio", "Estadio Llanero", 26300, 1968, c("shield", "hoops", "#33691e", "#fdd835")],
    ["Real Cordillera", "Cordillera", "COR", "Santiago", "Estadio Cordillera", 47500, 1917, c("classic", "half", "#4a148c", "#e0e0e0")],
  ],
};

function slug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const TEAMS: Team[] = LEAGUES.flatMap((league) =>
  TEAM_DEFS[league.id].map(([name, shortName, code, city, stadium, capacity, founded, crest]) => ({
    id: slug(shortName),
    competitionId: league.id,
    name,
    shortName,
    code,
    city,
    stadium,
    capacity,
    founded,
    crest,
  })),
);

// Two clubs share a short name across leagues ("Pampa"/"Pampero" are distinct, but keep ids unique).
const seen = new Set<string>();
for (const t of TEAMS) {
  if (seen.has(t.id)) t.id = `${t.id}-${t.competitionId.split("-")[1]}`;
  seen.add(t.id);
}

export const TEAM_BY_ID = new Map(TEAMS.map((t) => [t.id, t]));
export const LEAGUE_BY_ID = new Map(LEAGUES.map((l) => [l.id, l]));

export function toCompetition(l: LeagueDef): Competition {
  return {
    id: l.id,
    name: l.name,
    shortName: l.shortName,
    country: l.country,
    season: l.season,
    teamsCount: l.teamsCount,
    roundsCount: l.roundsCount,
    coverage: l.coverage,
  };
}
export type { LeagueDef };
