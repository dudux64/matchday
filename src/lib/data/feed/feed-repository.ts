/**
 * Real data: reads public/data/feed.json (written daily by the Python collector) and answers the
 * same interface as the demo. Nothing here invents a number: what the free source lacks stays empty
 * (no squads, no lineups, no corners/cards/shots/possession/xG).
 */
import type { DataSource, FeedMeta, HistoricalResult, Lineup, Match, MatchAnalysis, Outcome, Projection, SquadEntry, StandingRow, Team, TeamStatistics } from "@/lib/contracts";
import { writeAnalysis } from "../demo/analysis";
import { TIMEZONE, todayISO, addDays } from "../demo/world";
import type { HistoryQuery, MatchdayRepository, PointsTimelineEntry, TeamStatsQuery } from "../repository";
import { aggregate, expandProjection, resultFor } from "./feed-model";
import { FeedSchema, type Feed } from "./feed-types";

const FEED_URL = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/data/feed.json`;
const RELOAD_AFTER_MS = 5 * 60_000;

type Index = {
  feed: Feed;
  teamById: Map<string, Team>;
  matchById: Map<string, Match>;
  /** chronological */
  matchesByTeam: Map<string, Match[]>;
  currentSeason: Map<string, string>;
  projections: Map<string, Projection>;
};

let cache: { at: number; promise: Promise<Index> } | null = null;

async function readFeed(): Promise<unknown> {
  // Node scripts (smoke test) inject the parsed file; the browser fetches it.
  const injected = (globalThis as { __MATCHDAY_FEED__?: unknown }).__MATCHDAY_FEED__;
  if (injected) return injected;
  const res = await fetch(FEED_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`Não foi possível ler ${FEED_URL} (HTTP ${res.status}). Rode o coletor: python -X utf8 -m pipeline.run`);
  return res.json();
}

function buildIndex(feed: Feed): Index {
  const teamById = new Map(feed.teams.map((t) => [t.id, t]));
  const matches = [...feed.matches].sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const matchById = new Map(matches.map((m) => [m.id, m]));
  const matchesByTeam = new Map<string, Match[]>();
  for (const m of matches) {
    for (const id of [m.homeTeamId, m.awayTeamId]) {
      if (!matchesByTeam.has(id)) matchesByTeam.set(id, []);
      matchesByTeam.get(id)!.push(m);
    }
  }
  return {
    feed: { ...feed, matches },
    teamById,
    matchById,
    matchesByTeam,
    currentSeason: new Map(feed.competitions.map((c) => [c.id, c.season])),
    projections: new Map(),
  };
}

function load(): Promise<Index> {
  if (!cache || Date.now() - cache.at > RELOAD_AFTER_MS) {
    const promise = readFeed().then((raw) => buildIndex(FeedSchema.parse(raw)));
    promise.catch(() => (cache = null));
    cache = { at: Date.now(), promise };
  }
  return cache.promise;
}

const kickoffMs = (m: Match) => Date.parse(m.kickoff);
const dateOf = (m: Match) => m.kickoff.slice(0, 10); // kickoff is written in Brasília time
const normalise = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const outcomeOf = (h: number, a: number): Outcome => (h > a ? "home" : h === a ? "draw" : "away");

function finishedBefore(ix: Index, teamId: string, cutoffMs: number, opts: { season?: "current" | "all"; last?: number; competitionId?: string } = {}) {
  const list = ix.matchesByTeam.get(teamId) ?? [];
  const out: Match[] = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i];
    if (m.status !== "finished" || !m.score || kickoffMs(m) >= cutoffMs) continue;
    if (opts.season !== "all" && m.season !== ix.currentSeason.get(m.competitionId)) continue;
    if (opts.competitionId && m.competitionId !== opts.competitionId) continue;
    out.push(m);
    if (opts.last && out.length >= opts.last) break;
  }
  return out; // most recent first
}

function projectionOf(ix: Index, matchId: string): Projection | null {
  const hit = ix.projections.get(matchId);
  if (hit) return hit;
  const raw = ix.feed.projections[matchId];
  if (!raw) return null;
  const p = expandProjection(raw);
  ix.projections.set(matchId, p);
  return p;
}

/** Weekly collection time, or the later score refresh made by the 30-minute build (it writes lastUpdated). */
function latestUpdate(feed: Feed) {
  return Date.parse(feed.lastUpdated) > Date.parse(feed.generatedAt) ? feed.lastUpdated : feed.generatedAt;
}

export class FeedRepository implements MatchdayRepository {
  async getMeta(): Promise<FeedMeta> {
    const { feed } = await load();
    return { isDemo: false, lastUpdated: latestUpdate(feed), today: todayISO(), timezone: TIMEZONE, sourceName: feed.source.name };
  }

  async getDataSources(): Promise<DataSource[]> {
    const { feed } = await load();
    const at = feed.generatedAt;
    return [
      { id: "football-data", name: "football-data.org (plano gratuito)", kind: "partidas", description: "Calendário, placares, classificação e dados dos clubes de 12 competições. Placares conferidos a cada 30 minutos.", updatedAt: latestUpdate(feed), isDemo: false },
      { id: "modelo-poisson-elo", name: "Modelo Poisson + Elo do Matchday", kind: "modelo", description: "Probabilidades calculadas só com jogos anteriores, congeladas antes do apito.", updatedAt: at, isDemo: false },
      { id: "texto-regras", name: "Texto por regras", kind: "texto", description: "Análise escrita a partir dos números da própria página, sem IA.", updatedAt: at, isDemo: false },
    ];
  }

  async getCompetitions() {
    return (await load()).feed.competitions;
  }

  async getTeams(competitionId?: string) {
    const { feed } = await load();
    return competitionId ? feed.teams.filter((t) => t.competitionId === competitionId) : feed.teams;
  }

  async getTeam(id: string) {
    return (await load()).teamById.get(id) ?? null;
  }

  async getMatchesByDate(date: string) {
    return (await load()).feed.matches.filter((m) => dateOf(m) === date);
  }

  async getMatchCalendar(from: string, to: string) {
    const out: Record<string, number> = {};
    for (const m of (await load()).feed.matches) {
      const d = dateOf(m);
      if (d >= from && d <= to) out[d] = (out[d] ?? 0) + 1;
    }
    return out;
  }

  async getMatch(id: string) {
    return (await load()).matchById.get(id) ?? null;
  }

  async getTeamMatches(teamId: string, opts: { before?: string; limit?: number; status?: "finished" | "scheduled" } = {}) {
    const ix = await load();
    const cutoff = opts.before ? Date.parse(opts.before) : Infinity;
    const now = Date.now();
    let out = (ix.matchesByTeam.get(teamId) ?? []).filter((m) => kickoffMs(m) < cutoff);
    if (opts.status === "finished") out = out.filter((m) => m.status === "finished").reverse();
    else if (opts.status === "scheduled") out = out.filter((m) => m.status === "scheduled" && kickoffMs(m) > now);
    else out = [...out].reverse();
    return opts.limit ? out.slice(0, opts.limit) : out;
  }

  async getHeadToHead(a: string, b: string, limit = 10) {
    const ix = await load();
    return (ix.matchesByTeam.get(a) ?? [])
      .filter((m) => (m.homeTeamId === b || m.awayTeamId === b) && m.status === "finished")
      .reverse()
      .slice(0, limit);
  }

  async getTeamStatistics(teamId: string, q: TeamStatsQuery): Promise<TeamStatistics> {
    const ix = await load();
    let ms = finishedBefore(ix, teamId, q.before ? Date.parse(q.before) : Date.now(), { season: q.season ?? "current" });
    if (q.scope === "home") ms = ms.filter((m) => m.homeTeamId === teamId);
    if (q.scope === "away") ms = ms.filter((m) => m.awayTeamId === teamId);
    if (q.last) ms = ms.slice(0, q.last);
    return aggregate(teamId, q.scope, ms);
  }

  /** Current season of the team's main competition (its national league when it plays one). */
  async getPointsTimeline(teamId: string): Promise<PointsTimelineEntry[]> {
    const ix = await load();
    const team = ix.teamById.get(teamId);
    if (!team) return [];
    const ms = finishedBefore(ix, teamId, Date.now(), { competitionId: team.competitionId }).reverse();
    let cum = 0;
    return ms.map((m, i) => {
      const home = m.homeTeamId === teamId;
      const gf = home ? m.score!.home : m.score!.away;
      const ga = home ? m.score!.away : m.score!.home;
      const pts = gf > ga ? 3 : gf === ga ? 1 : 0;
      cum += pts;
      return { matchId: m.id, round: m.round ?? i + 1, date: dateOf(m), opponentId: home ? m.awayTeamId : m.homeTeamId, venue: home ? "home" : "away", goalsFor: gf, goalsAgainst: ga, points: pts, cumulative: cum };
    });
  }

  async getStandings(competitionId: string): Promise<StandingRow[]> {
    return (await load()).feed.standings[competitionId] ?? [];
  }

  async getSquad(): Promise<SquadEntry[]> {
    return []; // the free source has no squads with statistics
  }

  async getProbableLineup(): Promise<Lineup | null> {
    return null;
  }

  async getProjection(matchId: string) {
    return projectionOf(await load(), matchId);
  }

  async getProjections(matchIds: string[]) {
    const ix = await load();
    const out: Record<string, Projection> = {};
    for (const id of matchIds) {
      const p = projectionOf(ix, id);
      if (p) out[id] = p;
    }
    return out;
  }

  async getMatchAnalysis(matchId: string): Promise<MatchAnalysis | null> {
    const ix = await load();
    const m = ix.matchById.get(matchId);
    const projection = m ? projectionOf(ix, matchId) : null;
    if (!m || !projection) return null;
    const home = ix.teamById.get(m.homeTeamId)!;
    const away = ix.teamById.get(m.awayTeamId)!;
    const cutoff = kickoffMs(m);
    const hm = finishedBefore(ix, home.id, cutoff);
    const am = finishedBefore(ix, away.id, cutoff);
    const h2h = (ix.matchesByTeam.get(home.id) ?? []).filter((x) => (x.homeTeamId === away.id || x.awayTeamId === away.id) && x.status === "finished" && kickoffMs(x) < cutoff).slice(-6);
    let hw = 0, dr = 0, aw = 0;
    for (const x of h2h) {
      const r = resultFor(x, home.id);
      if (r === "V") hw++;
      else if (r === "E") dr++;
      else aw++;
    }
    const competition = ix.feed.competitions.find((c) => c.id === m.competitionId);
    return writeAnalysis({
      matchId,
      home,
      away,
      homeAll: aggregate(home.id, "overall", hm),
      awayAll: aggregate(away.id, "overall", am),
      homeAtHome: aggregate(home.id, "home", hm),
      awayAway: aggregate(away.id, "away", am),
      homeForm: hm.slice(0, 5).map((x) => resultFor(x, home.id)),
      awayForm: am.slice(0, 5).map((x) => resultFor(x, away.id)),
      h2h: { homeWins: hw, draws: dr, awayWins: aw, n: h2h.length },
      absences: { home: 0, away: 0, homeKey: [], awayKey: [] },
      projection,
      competitionName: competition?.name ?? m.competitionId,
      round: m.round,
      generatedAt: projection.generatedAt ?? ix.feed.generatedAt,
      sourceIds: ["football-data", "modelo-poisson-elo", "texto-regras"],
      hasXg: false,
      generator: "Texto por regras a partir dos números (sem IA)",
      isDemo: false,
    });
  }

  async getHistory(q: HistoryQuery): Promise<HistoricalResult[]> {
    const ix = await load();
    const needle = q.query ? normalise(q.query.trim()) : "";
    const out: HistoricalResult[] = [];
    for (const m of ix.feed.matches) {
      const d = dateOf(m);
      if (d < q.from || d > q.to || m.status !== "finished" || !m.score) continue;
      if (q.competitionId && m.competitionId !== q.competitionId) continue;
      if (needle) {
        const h = ix.teamById.get(m.homeTeamId)!;
        const a = ix.teamById.get(m.awayTeamId)!;
        if (!normalise(`${h.name} ${h.shortName} ${a.name} ${a.shortName}`).includes(needle)) continue;
      }
      const p = projectionOf(ix, m.id);
      if (!p) continue;
      const probs = p.outcome;
      const predicted: Outcome = probs.home >= probs.draw && probs.home >= probs.away ? "home" : probs.away >= probs.draw ? "away" : "draw";
      const actual = outcomeOf(m.score.home, m.score.away);
      const brier = (["home", "draw", "away"] as const).reduce((s, k) => s + (probs[k] - (k === actual ? 1 : 0)) ** 2, 0);
      out.push({
        matchId: m.id,
        kickoff: m.kickoff,
        competitionId: m.competitionId,
        homeTeamId: m.homeTeamId,
        awayTeamId: m.awayTeamId,
        score: m.score,
        probabilities: probs,
        expectedGoals: p.expectedGoals,
        predicted,
        actual,
        hit: predicted === actual,
        brier: Math.round(brier * 1000) / 1000,
        retroactive: p.retroactive,
      });
    }
    return out.sort((a, b) => b.kickoff.localeCompare(a.kickoff));
  }

  async search(query: string) {
    const ix = await load();
    const needle = normalise(query.trim());
    if (!needle) return { teams: [] as Team[], matches: [] as Match[] };
    const teams = ix.feed.teams.filter((t) => normalise(`${t.name} ${t.shortName} ${t.code} ${t.stadium ?? ""}`).includes(needle)).slice(0, 6);
    const ids = new Set(teams.map((t) => t.id));
    const today = todayISO();
    const matches = ix.feed.matches
      .filter((m) => dateOf(m) >= addDays(today, -1) && dateOf(m) <= addDays(today, 7) && (ids.has(m.homeTeamId) || ids.has(m.awayTeamId)))
      .slice(0, 6);
    return { teams, matches };
  }
}
