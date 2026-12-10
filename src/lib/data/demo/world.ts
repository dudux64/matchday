/**
 * The demo world: three seasons of fixtures for four fictional leagues, simulated once,
 * deterministically, around today's date. Nothing here is real.
 */
import type { Availability, GoalEvent, Player, Position, TeamMatchStats } from "@/lib/contracts";
import { LEAGUES, TEAMS, type LeagueDef } from "./catalog";
import { between, hash, int, pick, poisson, rng, round, weighted, type Rand } from "./rng";

export const TIMEZONE = "America/Sao_Paulo";
const DAY = 86_400_000;

/** Today as YYYY-MM-DD in Brasília time. */
export function todayISO(now = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  return new Date(d.getTime() + days * DAY).toISOString().slice(0, 10);
}

function mondayOf(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = Monday
  return addDays(iso, -dow);
}

export type RawMatch = {
  id: string;
  competitionId: string;
  season: string;
  seasonIndex: number; // 0 current, 1 previous, 2 two seasons ago
  round: number;
  date: string;
  kickoff: string;
  kickoffMs: number;
  homeTeamId: string;
  awayTeamId: string;
  venue: string;
  lambda: { home: number; away: number };
  result: { home: TeamMatchStats; away: TeamMatchStats; goals: GoalEvent[] };
};

export type DemoPlayer = Player & { depth: number; quality: number };

const POSITIONS: Position[] = ["GK", "GK", "DF", "DF", "DF", "DF", "DF", "DF", "MF", "MF", "MF", "MF", "MF", "MF", "FW", "FW", "FW", "FW"];
const SEASON_LABELS = ["2026/27", "2025/26", "2024/25"];

function seasonRatings(teamId: string, seasonIndex: number) {
  const base = rng(`strength:${teamId}`);
  const s = between(base, -1, 1);
  const drift = rng(`drift:${teamId}:${seasonIndex}`);
  const sd = s + between(drift, -0.25, 0.25);
  return {
    attack: Math.exp(0.24 * sd + between(drift, -0.08, 0.08)),
    defence: Math.exp(-0.22 * sd + between(drift, -0.08, 0.08)),
    cornersBias: between(base, 0.85, 1.2),
    cardsBias: between(base, 0.8, 1.25),
  };
}

function roundRobin(teamIds: string[], r: Rand): [string, string][][] {
  const ids = [...teamIds].sort(() => r() - 0.5);
  const n = ids.length;
  const rounds: [string, string][][] = [];
  const fixed = ids[0];
  let rest = ids.slice(1);
  for (let k = 0; k < n - 1; k++) {
    const order = [fixed, ...rest];
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = order[i];
      const b = order[n - 1 - i];
      pairs.push(k % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    rest = [rest[rest.length - 1], ...rest.slice(0, -1)];
  }
  return [...rounds, ...rounds.map((p) => p.map(([a, b]) => [b, a] as [string, string]))];
}

function makePlayers(teamId: string, league: LeagueDef): DemoPlayer[] {
  const r = rng(`players:${teamId}`);
  const used = new Set<number>();
  const usedNames = new Set<string>();
  const numbersByPos: Record<Position, number[]> = { GK: [1, 12, 23], DF: [2, 3, 4, 5, 6, 13, 14, 15, 22], MF: [8, 10, 16, 17, 18, 20, 21, 25], FW: [7, 9, 11, 19, 27, 29] };
  return POSITIONS.map((position, i) => {
    let name = "";
    for (let tries = 0; tries < 20; tries++) {
      name = `${pick(r, league.names.first)} ${pick(r, league.names.last)}`;
      if (!usedNames.has(name)) break;
    }
    usedNames.add(name);
    let number = numbersByPos[position].find((n) => !used.has(n)) ?? int(r, 30, 99);
    while (used.has(number)) number++;
    used.add(number);
    const samePosBefore = POSITIONS.slice(0, i).filter((p) => p === position).length;
    const [first, ...rest] = name.split(" ");
    const foreign = r() < 0.18;
    return {
      id: `${teamId}-p${i + 1}`,
      teamId,
      name,
      shortName: `${first[0]}. ${rest.join(" ")}`,
      position,
      number,
      age: int(r, 18, 34),
      nationality: foreign ? pick(r, ["Uruguai", "Colômbia", "Nigéria", "Japão", "França", "Chile", "Gana", "Croácia"]) : league.names.nationality,
      depth: samePosBefore,
      quality: between(r, 0.6, 1.4),
    };
  });
}

function pickScorer(r: Rand, players: DemoPlayer[], exclude?: string): DemoPlayer {
  const pool = players.filter((p) => p.position !== "GK" && p.id !== exclude);
  const w = pool.map((p) => {
    const pos = p.position === "FW" ? 4.2 : p.position === "MF" ? 2 : 0.55;
    const depth = p.position === "DF" ? (p.depth < 4 ? 1 : 0.25) : p.depth < 3 ? 1 : 0.3;
    return pos * depth * p.quality;
  });
  return weighted(r, pool, w);
}

function pickAssist(r: Rand, players: DemoPlayer[], scorerId: string): DemoPlayer | null {
  if (r() < 0.24) return null;
  const pool = players.filter((p) => p.position !== "GK" && p.id !== scorerId);
  const w = pool.map((p) => (p.position === "MF" ? 3 : p.position === "FW" ? 2.2 : 0.9) * (p.depth < 4 ? 1 : 0.3) * p.quality);
  return weighted(r, pool, w);
}

function simulate(
  r: Rand,
  league: LeagueDef,
  home: ReturnType<typeof seasonRatings>,
  away: ReturnType<typeof seasonRatings>,
  playersHome: DemoPlayer[] | null,
  playersAway: DemoPlayer[] | null,
) {
  const avg = league.baseGoals / 2;
  const lh = avg * home.attack * away.defence * league.homeAdvantage;
  const la = (avg * away.attack * home.defence) / Math.sqrt(league.homeAdvantage);
  const gh = poisson(r, lh);
  const ga = poisson(r, la);

  const side = (goals: number, lambda: number, att: number, opp: number, rat: typeof home, shareBase: number): TeamMatchStats => {
    const xg = Math.max(0.08, lambda * between(r, 0.72, 1.25) + (goals - lambda) * 0.18);
    const shots = Math.max(goals + 1, Math.round(xg * 7.2 + between(r, 2, 6)));
    const onTarget = Math.min(shots, Math.max(goals, Math.round(shots * between(r, 0.28, 0.42))));
    return {
      goals,
      xg: league.coverage.xg ? round(xg, 2) : null,
      shots,
      shotsOnTarget: onTarget,
      corners: poisson(r, 4.6 * rat.cornersBias * Math.sqrt(att / opp)),
      yellowCards: poisson(r, 1.95 * rat.cardsBias),
      redCards: r() < 0.055 ? 1 : 0,
      possession: league.coverage.possession ? shareBase : null,
      fouls: poisson(r, 11.5 * rat.cardsBias),
    };
  };
  const possHome = Math.round(Math.min(68, Math.max(32, 50 + (home.attack - away.attack) * 28 + between(r, -6, 6))));
  const homeStats = side(gh, lh, home.attack, away.attack, home, possHome);
  const awayStats = side(ga, la, away.attack, home.attack, away, 100 - possHome);

  const goals: GoalEvent[] = [];
  const addGoals = (n: number, s: "home" | "away", players: DemoPlayer[] | null) => {
    for (let i = 0; i < n; i++) {
      const lateBias = r() < 0.55 ? between(r, 46, 94) : between(r, 1, 46);
      const minute = Math.min(94, Math.max(1, Math.round(lateBias)));
      const scorer = players ? pickScorer(r, players) : null;
      const assist = players && scorer ? pickAssist(r, players, scorer.id) : null;
      goals.push({ minute, side: s, playerId: scorer?.id ?? null, assistId: assist?.id ?? null });
    }
  };
  addGoals(gh, "home", playersHome);
  addGoals(ga, "away", playersAway);
  goals.sort((a, b) => a.minute - b.minute);
  return { lambda: { home: round(lh, 3), away: round(la, 3) }, result: { home: homeStats, away: awayStats, goals } };
}

export type World = {
  today: string;
  builtAt: number;
  matches: RawMatch[];
  matchById: Map<string, RawMatch>;
  matchesByTeam: Map<string, RawMatch[]>;
  players: Map<string, DemoPlayer[]>;
  playerById: Map<string, DemoPlayer>;
};

let cached: World | null = null;

export function getWorld(): World {
  const today = todayISO();
  if (cached && cached.today === today) return cached;

  const players = new Map<string, DemoPlayer[]>();
  for (const t of TEAMS) {
    const league = LEAGUES.find((l) => l.id === t.competitionId)!;
    players.set(t.id, makePlayers(t.id, league));
  }

  const thisMonday = mondayOf(today);
  const matches: RawMatch[] = [];

  for (const league of LEAGUES) {
    const teamIds = TEAMS.filter((t) => t.competitionId === league.id).map((t) => t.id);
    for (let s = 0; s < 3; s++) {
      // Current season: round 1 was played 16 weeks before this week; earlier seasons a year apart.
      const seasonStartMonday = addDays(thisMonday, -16 * 7 - s * 52 * 7);
      const schedule = roundRobin(teamIds, rng(`schedule:${league.id}:${s}`));
      const ratings = new Map(teamIds.map((id) => [id, seasonRatings(id, s)]));
      schedule.forEach((pairs, ri) => {
        const roundNo = ri + 1;
        const weekMonday = addDays(seasonStartMonday, ri * 7);
        const order = rng(`order:${league.id}:${s}:${roundNo}`);
        const shuffled = [...pairs].sort(() => order() - 0.5);
        shuffled.forEach(([homeId, awayId], mi) => {
          const date = addDays(weekMonday, league.matchDays[mi]);
          const time = league.kickoffs[mi];
          const kickoff = `${date}T${time}:00-03:00`;
          const id = `${league.id.split("-")[1].slice(0, 3)}-${SEASON_LABELS[s].slice(2, 4)}${SEASON_LABELS[s].slice(5)}-r${roundNo}-${homeId}-${awayId}`;
          const r = rng(`match:${id}`);
          const homeTeam = TEAMS.find((t) => t.id === homeId)!;
          const sim = simulate(
            r,
            league,
            ratings.get(homeId)!,
            ratings.get(awayId)!,
            s === 0 ? players.get(homeId)! : null,
            s === 0 ? players.get(awayId)! : null,
          );
          matches.push({
            id,
            competitionId: league.id,
            season: SEASON_LABELS[s],
            seasonIndex: s,
            round: roundNo,
            date,
            kickoff,
            kickoffMs: Date.parse(kickoff),
            homeTeamId: homeId,
            awayTeamId: awayId,
            venue: homeTeam.stadium ?? "",
            ...sim,
          });
        });
      });
    }
  }

  matches.sort((a, b) => a.kickoffMs - b.kickoffMs || a.id.localeCompare(b.id));
  const matchesByTeam = new Map<string, RawMatch[]>();
  for (const m of matches) {
    for (const id of [m.homeTeamId, m.awayTeamId]) {
      const list = matchesByTeam.get(id) ?? [];
      list.push(m);
      matchesByTeam.set(id, list);
    }
  }
  const playerById = new Map<string, DemoPlayer>();
  for (const list of players.values()) for (const p of list) playerById.set(p.id, p);

  cached = { today, builtAt: Date.now(), matches, matchById: new Map(matches.map((m) => [m.id, m])), matchesByTeam, players, playerById };
  return cached;
}

/** Live clock: 45 minutes, a 15-minute break, 45 minutes plus stoppage. */
export function matchClock(kickoffMs: number, now = Date.now()): { status: "scheduled" | "live" | "finished"; minute: number | null } {
  const elapsed = Math.floor((now - kickoffMs) / 60_000);
  if (elapsed < 0) return { status: "scheduled", minute: null };
  if (elapsed <= 47) return { status: "live", minute: Math.max(1, elapsed) };
  if (elapsed <= 62) return { status: "live", minute: 45 };
  if (elapsed <= 111) return { status: "live", minute: Math.min(90, elapsed - 17) };
  return { status: "finished", minute: null };
}

const INJURIES = ["Lesão muscular na coxa", "Entorse no tornozelo", "Dores no joelho", "Lesão no ombro", "Desconforto na panturrilha", "Fratura no pé"];

/** Availability changes week by week, and is identical for everyone looking at the same week. */
export function availabilityFor(player: DemoPlayer, asOf: string): Availability {
  const week = mondayOf(asOf);
  const r = rng(`avail:${player.teamId}:${week}`);
  const roster = getWorld().players.get(player.teamId)!;
  const injured = new Set<string>();
  const suspended = new Set<string>();
  const doubtful = new Set<string>();
  const nInj = weighted(r, [0, 1, 2], [3, 5, 2]);
  for (let i = 0; i < nInj; i++) injured.add(pick(r, roster).id);
  if (r() < 0.45) suspended.add(pick(r, roster.filter((p) => p.position !== "GK")).id);
  if (r() < 0.5) doubtful.add(pick(r, roster).id);
  const pr = rng(`avail:${player.id}:${week}`);
  if (injured.has(player.id)) {
    return { status: "injured", reason: pick(pr, INJURIES), expectedReturn: addDays(week, int(pr, 9, 40)) };
  }
  if (suspended.has(player.id)) {
    return { status: "suspended", reason: pr() < 0.7 ? "Terceiro cartão amarelo" : "Expulsão na rodada anterior", expectedReturn: addDays(week, 7) };
  }
  if (doubtful.has(player.id)) return { status: "doubtful", reason: "Treinou separado durante a semana", expectedReturn: null };
  return { status: "available", reason: null, expectedReturn: null };
}

export { hash };
