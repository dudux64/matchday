/**
 * The only door between the interface and the data. Pages and hooks import `repository` from
 * "@/lib/data" and never know where the data comes from. To move to Supabase, write a class that
 * implements this interface and change the one line in src/lib/data/index.ts.
 */
import type {
  Competition,
  DataSource,
  FeedMeta,
  HistoricalResult,
  Lineup,
  Match,
  MatchAnalysis,
  Projection,
  SquadEntry,
  StandingRow,
  StatScope,
  Team,
  TeamStatistics,
} from "@/lib/contracts";

export type TeamStatsQuery = {
  scope: StatScope;
  /** only the last N finished matches */
  last?: number;
  /** only matches that kicked off before this instant (ISO); defaults to now */
  before?: string;
  /** "current" season (default) or every season available */
  season?: "current" | "all";
};

export type HistoryQuery = {
  from: string; // YYYY-MM-DD, inclusive
  to: string; // YYYY-MM-DD, inclusive
  competitionId?: string;
  query?: string;
};

export type PointsTimelineEntry = {
  matchId: string;
  round: number;
  date: string;
  opponentId: string;
  venue: "home" | "away";
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  cumulative: number;
};

export interface MatchdayRepository {
  getMeta(): Promise<FeedMeta>;
  getDataSources(): Promise<DataSource[]>;

  getCompetitions(): Promise<Competition[]>;
  getTeams(competitionId?: string): Promise<Team[]>;
  getTeam(id: string): Promise<Team | null>;

  getMatchesByDate(date: string): Promise<Match[]>;
  /** number of matches per day in a range, for calendars */
  getMatchCalendar(from: string, to: string): Promise<Record<string, number>>;
  getMatch(id: string): Promise<Match | null>;
  getTeamMatches(teamId: string, opts?: { before?: string; limit?: number; status?: "finished" | "scheduled" }): Promise<Match[]>;
  getHeadToHead(teamA: string, teamB: string, limit?: number): Promise<Match[]>;

  getTeamStatistics(teamId: string, q: TeamStatsQuery): Promise<TeamStatistics>;
  getPointsTimeline(teamId: string): Promise<PointsTimelineEntry[]>;
  getStandings(competitionId: string): Promise<StandingRow[]>;

  getSquad(teamId: string, asOf?: string): Promise<SquadEntry[]>;
  getProbableLineup(matchId: string, teamId: string): Promise<Lineup | null>;

  getProjection(matchId: string): Promise<Projection | null>;
  getProjections(matchIds: string[]): Promise<Record<string, Projection>>;
  getMatchAnalysis(matchId: string): Promise<MatchAnalysis | null>;

  getHistory(q: HistoryQuery): Promise<HistoricalResult[]>;
  search(query: string): Promise<{ teams: Team[]; matches: Match[] }>;
}
