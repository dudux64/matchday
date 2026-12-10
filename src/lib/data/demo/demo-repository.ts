import {
  HistoricalResultSchema,
  MatchAnalysisSchema,
  MatchSchema,
  type DataSource,
  type FeedMeta,
  type HistoricalResult,
  type Lineup,
  type Match,
  type MatchAnalysis,
  type Outcome,
  type Projection,
  type SquadEntry,
  type StandingRow,
  type Team,
  type TeamStatistics,
} from "@/lib/contracts";
import type { HistoryQuery, MatchdayRepository, PointsTimelineEntry, TeamStatsQuery } from "../repository";
import { writeAnalysis } from "./analysis";
import { LEAGUE_BY_ID, LEAGUES, TEAM_BY_ID, TEAMS, toCompetition } from "./catalog";
import { aggregate, project, resultFor } from "./model";
import { rng } from "./rng";
import { addDays, availabilityFor, getWorld, matchClock, TIMEZONE, todayISO, type RawMatch } from "./world";

const FINISH_AFTER_MS = 112 * 60_000;
const DEV = process.env.NODE_ENV !== "production";

/** Simulated network latency so loading states are real. Set NEXT_PUBLIC_DEMO_LATENCY=0 to disable. */
const LATENCY = Number(process.env.NEXT_PUBLIC_DEMO_LATENCY ?? 260);
const wait = <T,>(value: T, extra = 0): Promise<T> =>
  LATENCY <= 0 ? Promise.resolve(value) : new Promise((res) => setTimeout(() => res(value), LATENCY * (0.6 + Math.random() * 0.8) + extra));

const isFinished = (m: RawMatch, now: number) => m.kickoffMs + FINISH_AFTER_MS < now;
const outcomeOf = (h: number, a: number): Outcome => (h > a ? "home" : h === a ? "draw" : "away");

function toMatch(m: RawMatch, now = Date.now()): Match {
  const clock = matchClock(m.kickoffMs, now);
  let score: Match["score"] = null;
  let goals: Match["goals"] = [];
  let stats: Match["stats"] = null;
  if (clock.status === "finished") {
    score = { home: m.result.home.goals, away: m.result.away.goals };
    goals = m.result.goals;
    stats = { home: m.result.home, away: m.result.away };
  } else if (clock.status === "live") {
    goals = m.result.goals.filter((g) => g.minute <= (clock.minute ?? 0));
    score = { home: goals.filter((g) => g.side === "home").length, away: goals.filter((g) => g.side === "away").length };
  }
  const match: Match = {
    id: m.id,
    competitionId: m.competitionId,
    season: m.season,
    round: m.round,
    kickoff: m.kickoff,
    homeTeamId: m.homeTeamId,
    awayTeamId: m.awayTeamId,
    venue: m.venue,
    status: clock.status,
    minute: clock.minute,
    score,
    stats,
    goals,
  };
  return DEV ? MatchSchema.parse(match) : match;
}

/** Finished matches of a team before a cut-off, most recent first. */
function finishedBefore(teamId: string, cutoffMs: number, now: number, opts: { season?: "current" | "all"; last?: number } = {}) {
  const list = getWorld().matchesByTeam.get(teamId) ?? [];
  const out: RawMatch[] = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i];
    if (m.kickoffMs >= cutoffMs || !isFinished(m, now)) continue;
    if (opts.season !== "all" && m.seasonIndex !== 0) continue;
    out.push(m);
    if (opts.last && out.length >= opts.last) break;
  }
  return out;
}

const projectionCache = new Map<string, Projection>();

function projectionFor(m: RawMatch, now: number): Projection {
  const key = m.id;
  const hit = projectionCache.get(key);
  if (hit) return hit;
  // A rolling window of the last 20 league matches of each club, before kick-off.
  const window = (teamId: string) => finishedBefore(teamId, m.kickoffMs, now, { season: "all", last: 20 }).filter((x) => x.competitionId === m.competitionId);
  const league: RawMatch[] = [];
  const all = getWorld().matches;
  for (let i = all.length - 1; i >= 0 && league.length < 150; i--) {
    const x = all[i];
    if (x.competitionId === m.competitionId && x.kickoffMs < m.kickoffMs && isFinished(x, now)) league.push(x);
  }
  const p = project(m.homeTeamId, m.awayTeamId, m.competitionId, { home: window(m.homeTeamId), away: window(m.awayTeamId), league });
  projectionCache.set(key, p);
  return p;
}

function normalise(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function demoSources(updatedAt: string): DataSource[] {
  return [
    { id: "feed-partidas", name: "Feed de partidas (demonstração)", kind: "partidas", description: "Calendário, placares e estatísticas por equipe de quatro ligas fictícias.", updatedAt, isDemo: true },
    { id: "feed-eventos", name: "Eventos de jogo (demonstração)", kind: "eventos", description: "Gols por minuto, autores e assistências da temporada atual.", updatedAt, isDemo: true },
    { id: "elencos", name: "Elencos e disponibilidade (demonstração)", kind: "jogadores", description: "Jogadores, números da temporada, lesões e suspensões semanais.", updatedAt, isDemo: true },
    { id: "modelo-poisson", name: "Modelo Poisson Matchday", kind: "modelo", description: "Projeção de gols por força de ataque e defesa, com 20 jogos de janela.", updatedAt, isDemo: true },
    { id: "texto-regras", name: "Redação por regras", kind: "texto", description: "Texto montado a partir das estatísticas, no lugar do modelo de linguagem.", updatedAt, isDemo: true },
  ];
}

export class DemoRepository implements MatchdayRepository {
  private now() {
    return Date.now();
  }

  async getMeta(): Promise<FeedMeta> {
    const w = getWorld();
    const updated = new Date(Math.floor(w.builtAt / 60_000) * 60_000).toISOString();
    return wait({ isDemo: true, lastUpdated: updated, today: todayISO(), timezone: TIMEZONE });
  }

  async getDataSources() {
    const meta = await this.getMeta();
    return demoSources(meta.lastUpdated);
  }

  async getCompetitions() {
    return wait(LEAGUES.map(toCompetition));
  }

  async getTeams(competitionId?: string) {
    return wait(competitionId ? TEAMS.filter((t) => t.competitionId === competitionId) : TEAMS);
  }

  async getTeam(id: string) {
    return wait(TEAM_BY_ID.get(id) ?? null);
  }

  async getMatchesByDate(date: string) {
    const now = this.now();
    return wait(getWorld().matches.filter((m) => m.date === date).map((m) => toMatch(m, now)));
  }

  async getMatchCalendar(from: string, to: string) {
    const out: Record<string, number> = {};
    for (const m of getWorld().matches) if (m.date >= from && m.date <= to) out[m.date] = (out[m.date] ?? 0) + 1;
    return wait(out);
  }

  async getMatch(id: string) {
    const m = getWorld().matchById.get(id);
    return wait(m ? toMatch(m, this.now()) : null);
  }

  async getTeamMatches(teamId: string, opts: { before?: string; limit?: number; status?: "finished" | "scheduled" } = {}) {
    const now = this.now();
    const cutoff = opts.before ? Date.parse(opts.before) : Infinity;
    const list = getWorld().matchesByTeam.get(teamId) ?? [];
    let out = list.filter((m) => m.kickoffMs < cutoff);
    if (opts.status === "finished") out = out.filter((m) => isFinished(m, now)).reverse();
    if (opts.status === "scheduled") out = out.filter((m) => m.kickoffMs > now);
    if (!opts.status) out = [...out].reverse();
    if (opts.limit) out = out.slice(0, opts.limit);
    return wait(out.map((m) => toMatch(m, now)));
  }

  async getHeadToHead(a: string, b: string, limit = 10) {
    const now = this.now();
    const list = (getWorld().matchesByTeam.get(a) ?? []).filter((m) => (m.homeTeamId === b || m.awayTeamId === b) && isFinished(m, now));
    return wait(list.reverse().slice(0, limit).map((m) => toMatch(m, now)));
  }

  async getTeamStatistics(teamId: string, q: TeamStatsQuery): Promise<TeamStatistics> {
    const now = this.now();
    const cutoff = q.before ? Date.parse(q.before) : now;
    let ms = finishedBefore(teamId, cutoff, now, { season: q.season ?? "current" });
    if (q.scope === "home") ms = ms.filter((m) => m.homeTeamId === teamId);
    if (q.scope === "away") ms = ms.filter((m) => m.awayTeamId === teamId);
    if (q.last) ms = ms.slice(0, q.last);
    return wait(aggregate(teamId, q.scope, ms));
  }

  async getPointsTimeline(teamId: string): Promise<PointsTimelineEntry[]> {
    const now = this.now();
    const ms = finishedBefore(teamId, now, now, { season: "current" }).reverse();
    let cum = 0;
    return wait(
      ms.map((m) => {
        const home = m.homeTeamId === teamId;
        const gf = home ? m.result.home.goals : m.result.away.goals;
        const ga = home ? m.result.away.goals : m.result.home.goals;
        const pts = gf > ga ? 3 : gf === ga ? 1 : 0;
        cum += pts;
        return { matchId: m.id, round: m.round, date: m.date, opponentId: home ? m.awayTeamId : m.homeTeamId, venue: home ? "home" : "away", goalsFor: gf, goalsAgainst: ga, points: pts, cumulative: cum };
      }),
    );
  }

  async getStandings(competitionId: string): Promise<StandingRow[]> {
    const now = this.now();
    const teams = TEAMS.filter((t) => t.competitionId === competitionId);
    const rows = teams.map((t) => {
      const ms = finishedBefore(t.id, now, now, { season: "current" });
      const s = aggregate(t.id, "overall", ms);
      const form = ms.slice(0, 5).map((m) => resultFor(m, t.id));
      return { teamId: t.id, position: 0, played: s.sampleSize, wins: s.wins, draws: s.draws, losses: s.losses, goalsFor: s.goalsFor, goalsAgainst: s.goalsAgainst, points: s.points, form };
    });
    rows.sort((a, b) => b.points - a.points || b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) || b.goalsFor - a.goalsFor || a.teamId.localeCompare(b.teamId));
    rows.forEach((r, i) => (r.position = i + 1));
    return wait(rows);
  }

  async getSquad(teamId: string, asOf = todayISO()): Promise<SquadEntry[]> {
    const w = getWorld();
    const now = this.now();
    const roster = w.players.get(teamId) ?? [];
    const league = LEAGUE_BY_ID.get(TEAM_BY_ID.get(teamId)!.competitionId)!;
    const ms = finishedBefore(teamId, now, now, { season: "current" });
    const played = ms.length;
    return wait(
      roster.map((p) => {
        let goals = 0, assists = 0;
        for (const m of ms) for (const g of m.result.goals) {
          if (g.playerId === p.id) goals++;
          if (g.assistId === p.id) assists++;
        }
        const r = rng(`pstats:${p.id}:${played}`);
        const starter = p.position === "GK" ? p.depth === 0 : p.position === "DF" ? p.depth < 4 : p.depth < 3;
        const share = starter ? 0.78 + r() * 0.2 : 0.18 + r() * 0.35;
        const apps = Math.max(goals > 0 || assists > 0 ? 1 : 0, Math.round(played * share));
        const minutes = Math.round(apps * (starter ? 78 + r() * 10 : 28 + r() * 20));
        const shotsBase = p.position === "FW" ? 2.4 : p.position === "MF" ? 1.1 : p.position === "DF" ? 0.35 : 0;
        const shots = Math.max(goals, Math.round(apps * shotsBase * (0.7 + r() * 0.6) + goals * 1.5));
        const sot = Math.min(shots, Math.max(goals, Math.round(shots * (0.32 + r() * 0.15))));
        const keyPasses = Math.round(apps * (p.position === "MF" ? 1.3 : p.position === "FW" ? 0.8 : 0.3) * (0.7 + r() * 0.6) + assists * 1.2);
        const yellow = Math.round(apps * (p.position === "DF" ? 0.22 : p.position === "MF" ? 0.18 : 0.08) * (0.5 + r()));
        return {
          player: { id: p.id, teamId: p.teamId, name: p.name, shortName: p.shortName, position: p.position, number: p.number, age: p.age, nationality: p.nationality },
          stats: {
            playerId: p.id,
            season: "2026/27",
            appearances: apps,
            minutes,
            goals,
            assists,
            shots,
            shotsOnTarget: sot,
            keyPasses,
            yellowCards: yellow,
            redCards: r() < 0.06 && apps > 3 ? 1 : 0,
            rating: league.coverage.playerRatings && apps > 0 ? Math.round((6.2 + p.quality * 0.6 + (goals + assists) / Math.max(4, apps) + r() * 0.3) * 100) / 100 : null,
          },
          availability: availabilityFor(p, asOf),
        };
      }),
    );
  }

  async getProbableLineup(matchId: string, teamId: string): Promise<Lineup | null> {
    const m = getWorld().matchById.get(matchId);
    if (!m) return wait(null);
    const league = LEAGUE_BY_ID.get(m.competitionId)!;
    if (!league.coverage.lineups) return wait(null);
    const roster = getWorld().players.get(teamId) ?? [];
    const ok = roster.filter((p) => availabilityFor(p, m.date).status !== "injured" && availabilityFor(p, m.date).status !== "suspended");
    const best = (pos: string, n: number) => ok.filter((p) => p.position === pos).sort((a, b) => a.depth - b.depth || b.quality - a.quality).slice(0, n);
    const lines = [best("GK", 1), best("DF", 4), best("MF", 3), best("FW", 3)];
    return wait({
      teamId,
      formation: "4-3-3",
      confirmed: false,
      starters: lines.flatMap((players, line) => players.map((p, i) => ({ playerId: p.id, line, slot: (i + 1) / (players.length + 1) }))),
    });
  }

  async getProjection(matchId: string) {
    const m = getWorld().matchById.get(matchId);
    return wait(m ? projectionFor(m, this.now()) : null);
  }

  async getProjections(matchIds: string[]) {
    const now = this.now();
    const out: Record<string, Projection> = {};
    for (const id of matchIds) {
      const m = getWorld().matchById.get(id);
      if (m) out[id] = projectionFor(m, now);
    }
    return wait(out);
  }

  async getMatchAnalysis(matchId: string): Promise<MatchAnalysis | null> {
    const w = getWorld();
    const m = w.matchById.get(matchId);
    if (!m) return wait(null);
    const now = this.now();
    const home = TEAM_BY_ID.get(m.homeTeamId)!;
    const away = TEAM_BY_ID.get(m.awayTeamId)!;
    const before = (id: string) => finishedBefore(id, m.kickoffMs, now, { season: "current" });
    const hm = before(home.id);
    const am = before(away.id);
    const h2hList = (w.matchesByTeam.get(home.id) ?? []).filter((x) => (x.homeTeamId === away.id || x.awayTeamId === away.id) && x.kickoffMs < m.kickoffMs && isFinished(x, now)).slice(-6);
    let hw = 0, dr = 0, aw = 0;
    for (const x of h2hList) {
      const r = resultFor(x, home.id);
      if (r === "V") hw++;
      else if (r === "E") dr++;
      else aw++;
    }
    const absences = (teamId: string) => {
      const roster = w.players.get(teamId) ?? [];
      const out = roster.filter((p) => ["injured", "suspended"].includes(availabilityFor(p, m.date).status));
      const key = out.filter((p) => p.depth < (p.position === "DF" ? 4 : 3)).map((p) => p.shortName).slice(0, 2);
      return { n: out.length, key };
    };
    const ha = absences(home.id);
    const aa = absences(away.id);
    // Analyses are written the morning of match day, 09:00 Brasília.
    const generatedAt = `${m.date}T09:00:00-03:00`;
    const league = LEAGUE_BY_ID.get(m.competitionId)!;
    const analysis = writeAnalysis({
      matchId,
      home,
      away,
      homeAll: aggregate(home.id, "overall", hm),
      awayAll: aggregate(away.id, "overall", am),
      homeAtHome: aggregate(home.id, "home", hm.filter((x) => x.homeTeamId === home.id)),
      awayAway: aggregate(away.id, "away", am.filter((x) => x.awayTeamId === away.id)),
      homeForm: hm.slice(0, 5).map((x) => resultFor(x, home.id)),
      awayForm: am.slice(0, 5).map((x) => resultFor(x, away.id)),
      h2h: { homeWins: hw, draws: dr, awayWins: aw, n: h2hList.length },
      absences: { home: ha.n, away: aa.n, homeKey: ha.key, awayKey: aa.key },
      projection: projectionFor(m, now),
      competitionName: league.name,
      round: m.round,
      generatedAt,
      sourceIds: ["feed-partidas", "feed-eventos", "elencos", "modelo-poisson", "texto-regras"],
      hasXg: league.coverage.xg,
    });
    return wait(DEV ? MatchAnalysisSchema.parse(analysis) : analysis, 120);
  }

  async getHistory(q: HistoryQuery): Promise<HistoricalResult[]> {
    const now = this.now();
    const needle = q.query ? normalise(q.query.trim()) : "";
    const out: HistoricalResult[] = [];
    for (const m of getWorld().matches) {
      if (m.date < q.from || m.date > q.to || !isFinished(m, now)) continue;
      if (q.competitionId && m.competitionId !== q.competitionId) continue;
      if (needle) {
        const h = TEAM_BY_ID.get(m.homeTeamId)!;
        const a = TEAM_BY_ID.get(m.awayTeamId)!;
        if (!normalise(`${h.name} ${h.shortName} ${a.name} ${a.shortName}`).includes(needle)) continue;
      }
      const p = projectionFor(m, now);
      const probs = p.outcome;
      const predicted: Outcome = probs.home >= probs.draw && probs.home >= probs.away ? "home" : probs.away >= probs.draw ? "away" : "draw";
      const actual = outcomeOf(m.result.home.goals, m.result.away.goals);
      const brier = (["home", "draw", "away"] as const).reduce((s, k) => s + (probs[k] - (k === actual ? 1 : 0)) ** 2, 0);
      const row: HistoricalResult = {
        matchId: m.id,
        kickoff: m.kickoff,
        competitionId: m.competitionId,
        homeTeamId: m.homeTeamId,
        awayTeamId: m.awayTeamId,
        score: { home: m.result.home.goals, away: m.result.away.goals },
        probabilities: probs,
        expectedGoals: p.expectedGoals,
        predicted,
        actual,
        hit: predicted === actual,
        brier: Math.round(brier * 1000) / 1000,
      };
      out.push(DEV ? HistoricalResultSchema.parse(row) : row);
    }
    out.sort((a, b) => b.kickoff.localeCompare(a.kickoff));
    return wait(out);
  }

  async search(query: string) {
    const needle = normalise(query.trim());
    if (!needle) return wait({ teams: [] as Team[], matches: [] as Match[] });
    const teams = TEAMS.filter((t) => normalise(`${t.name} ${t.shortName} ${t.city} ${t.code}`).includes(needle)).slice(0, 6);
    const now = this.now();
    const today = todayISO();
    const ids = new Set(teams.map((t) => t.id));
    const matches = getWorld()
      .matches.filter((m) => m.date >= addDays(today, -1) && m.date <= addDays(today, 7) && (ids.has(m.homeTeamId) || ids.has(m.awayTeamId)))
      .slice(0, 6)
      .map((m) => toMatch(m, now));
    return wait({ teams, matches }, -120);
  }
}
