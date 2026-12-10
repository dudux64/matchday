/**
 * Matchday data contracts.
 *
 * Every page consumes these shapes and nothing else. The demo repository produces them today;
 * a Supabase repository will produce the same shapes later (see docs/DATA-CONTRACTS.md).
 * Values that a source does not provide are `null`, never 0.
 */
import { z } from "zod";

export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD");
export const IsoDateTime = z.string().datetime({ offset: true });
const Pct = z.number().min(0).max(1);

/* ---------- Competitions ---------- */
export const CompetitionSchema = z.object({
  id: z.string(),
  name: z.string(),
  shortName: z.string(),
  country: z.string(),
  season: z.string(),
  teamsCount: z.number().int().positive(),
  roundsCount: z.number().int().positive(),
  coverage: z.object({
    xg: z.boolean(),
    possession: z.boolean(),
    lineups: z.boolean(),
    playerRatings: z.boolean(),
  }),
});
export type Competition = z.infer<typeof CompetitionSchema>;

/* ---------- Teams ---------- */
export const CrestSchema = z.object({
  shape: z.enum(["shield", "round", "classic", "diamond"]),
  pattern: z.enum(["plain", "stripes", "hoops", "half", "sash", "chevron"]),
  primary: z.string(),
  secondary: z.string(),
  ink: z.string(),
  /** real badge image; the SVG above is the fallback */
  imageUrl: z.string().url().nullable().optional(),
});
export type Crest = z.infer<typeof CrestSchema>;

export const TeamSchema = z.object({
  id: z.string(),
  competitionId: z.string(),
  name: z.string(),
  shortName: z.string(),
  code: z.string().length(3),
  city: z.string().nullable(),
  stadium: z.string().nullable(),
  capacity: z.number().int().positive().nullable(),
  founded: z.number().int().nullable(),
  country: z.string().nullable().optional(),
  crest: CrestSchema,
});
export type Team = z.infer<typeof TeamSchema>;

/* ---------- Matches ---------- */
export const TeamMatchStatsSchema = z.object({
  goals: z.number().int().nonnegative(),
  xg: z.number().nonnegative().nullable(),
  shots: z.number().int().nonnegative(),
  shotsOnTarget: z.number().int().nonnegative(),
  corners: z.number().int().nonnegative(),
  yellowCards: z.number().int().nonnegative(),
  redCards: z.number().int().nonnegative(),
  possession: z.number().min(0).max(100).nullable(),
  fouls: z.number().int().nonnegative(),
});
export type TeamMatchStats = z.infer<typeof TeamMatchStatsSchema>;

export const GoalEventSchema = z.object({
  minute: z.number().int().min(1).max(95),
  side: z.enum(["home", "away"]),
  playerId: z.string().nullable(),
  assistId: z.string().nullable(),
});
export type GoalEvent = z.infer<typeof GoalEventSchema>;

export const MatchStatusSchema = z.enum(["scheduled", "live", "finished"]);
export type MatchStatus = z.infer<typeof MatchStatusSchema>;

export const MatchSchema = z.object({
  id: z.string(),
  competitionId: z.string(),
  season: z.string(),
  round: z.number().int().positive().nullable(),
  kickoff: IsoDateTime,
  homeTeamId: z.string(),
  awayTeamId: z.string(),
  venue: z.string().nullable(),
  status: MatchStatusSchema,
  minute: z.number().int().nullable(),
  score: z.object({ home: z.number().int(), away: z.number().int() }).nullable(),
  stats: z.object({ home: TeamMatchStatsSchema, away: TeamMatchStatsSchema }).nullable(),
  goals: z.array(GoalEventSchema),
});
export type Match = z.infer<typeof MatchSchema>;

/* ---------- Team statistics (aggregated from finished matches) ---------- */
export const StatScopeSchema = z.enum(["overall", "home", "away"]);
export type StatScope = z.infer<typeof StatScopeSchema>;

export const TeamStatisticsSchema = z.object({
  teamId: z.string(),
  scope: StatScopeSchema,
  sampleSize: z.number().int().nonnegative(),
  wins: z.number().int(),
  draws: z.number().int(),
  losses: z.number().int(),
  goalsFor: z.number().int(),
  goalsAgainst: z.number().int(),
  points: z.number().int(),
  pointsPct: Pct.nullable(),
  avgGoalsFor: z.number().nullable(),
  avgGoalsAgainst: z.number().nullable(),
  avgCornersFor: z.number().nullable(),
  avgCornersAgainst: z.number().nullable(),
  avgCards: z.number().nullable(),
  avgShots: z.number().nullable(),
  avgShotsOnTarget: z.number().nullable(),
  avgPossession: z.number().nullable(),
  avgXg: z.number().nullable(),
  avgXga: z.number().nullable(),
  cleanSheetPct: Pct.nullable(),
  bttsPct: Pct.nullable(),
  over15Pct: Pct.nullable(),
  over25Pct: Pct.nullable(),
  over35Pct: Pct.nullable(),
  failedToScorePct: Pct.nullable(),
  corners95Pct: Pct.nullable(),
  cards45Pct: Pct.nullable(),
  /** goals scored / conceded per 15-minute band: 1-15, 16-30, 31-45, 46-60, 61-75, 76-90 */
  goalsByBand: z.object({ scored: z.array(z.number().int()).length(6), conceded: z.array(z.number().int()).length(6) }).nullable(),
});
export type TeamStatistics = z.infer<typeof TeamStatisticsSchema>;

/* ---------- Players ---------- */
export const PositionSchema = z.enum(["GK", "DF", "MF", "FW"]);
export type Position = z.infer<typeof PositionSchema>;

export const PlayerSchema = z.object({
  id: z.string(),
  teamId: z.string(),
  name: z.string(),
  shortName: z.string(),
  position: PositionSchema,
  number: z.number().int().min(1).max(99),
  age: z.number().int(),
  nationality: z.string(),
});
export type Player = z.infer<typeof PlayerSchema>;

export const AvailabilitySchema = z.object({
  status: z.enum(["available", "injured", "suspended", "doubtful"]),
  reason: z.string().nullable(),
  expectedReturn: IsoDate.nullable(),
});
export type Availability = z.infer<typeof AvailabilitySchema>;

export const PlayerStatisticsSchema = z.object({
  playerId: z.string(),
  season: z.string(),
  appearances: z.number().int(),
  minutes: z.number().int(),
  goals: z.number().int(),
  assists: z.number().int(),
  shots: z.number().int(),
  shotsOnTarget: z.number().int(),
  keyPasses: z.number().int(),
  yellowCards: z.number().int(),
  redCards: z.number().int(),
  rating: z.number().nullable(),
});
export type PlayerStatistics = z.infer<typeof PlayerStatisticsSchema>;

export const SquadEntrySchema = z.object({
  player: PlayerSchema,
  stats: PlayerStatisticsSchema,
  availability: AvailabilitySchema,
});
export type SquadEntry = z.infer<typeof SquadEntrySchema>;

export const LineupSchema = z.object({
  teamId: z.string(),
  formation: z.string(),
  confirmed: z.boolean(),
  starters: z.array(z.object({ playerId: z.string(), line: z.number().int().min(0).max(4), slot: z.number() })),
});
export type Lineup = z.infer<typeof LineupSchema>;

/* ---------- Projections and analysis ---------- */
export const ProjectionSchema = z.object({
  method: z.enum(["poisson-independente", "poisson-elo"]),
  /** frozen before kick-off (false) or recalculated later with only pre-match data (true) */
  retroactive: z.boolean().optional(),
  generatedAt: IsoDateTime.nullable().optional(),
  basedOnMatches: z.object({ home: z.number().int(), away: z.number().int() }),
  expectedGoals: z.object({ home: z.number(), away: z.number() }),
  outcome: z.object({ home: Pct, draw: Pct, away: Pct }),
  over15: Pct,
  over25: Pct,
  over35: Pct,
  btts: Pct,
  /** P(home = i, away = j) for i, j in 0..5 */
  scoreMatrix: z.array(z.array(Pct)),
  topScores: z.array(z.object({ home: z.number().int(), away: z.number().int(), p: Pct })),
  /** P(total goals = k) for k = 0..5, last bucket is 6+ */
  totalGoals: z.array(Pct).length(7),
  totalGoals80: z.tuple([z.number().int(), z.number().int()]),
  expectedCorners: z.object({ home: z.number(), away: z.number() }).nullable(),
  expectedCards: z.object({ home: z.number(), away: z.number() }).nullable(),
  confidence: z.enum(["baixa", "média", "alta"]),
  limitations: z.array(z.string()),
});
export type Projection = z.infer<typeof ProjectionSchema>;

export const DataSourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["partidas", "eventos", "jogadores", "modelo", "texto"]),
  description: z.string(),
  updatedAt: IsoDateTime,
  isDemo: z.boolean(),
});
export type DataSource = z.infer<typeof DataSourceSchema>;

export const MatchAnalysisSchema = z.object({
  matchId: z.string(),
  generatedAt: IsoDateTime,
  generator: z.string(),
  isDemo: z.boolean(),
  headline: z.string(),
  summary: z.string(),
  context: z.array(z.string()),
  strengths: z.object({ home: z.array(z.string()), away: z.array(z.string()) }),
  weaknesses: z.object({ home: z.array(z.string()), away: z.array(z.string()) }),
  trends: z.array(z.string()),
  swingFactors: z.array(z.string()),
  conclusion: z.string(),
  sourceIds: z.array(z.string()),
  projection: ProjectionSchema,
});
export type MatchAnalysis = z.infer<typeof MatchAnalysisSchema>;

/* ---------- History ---------- */
export const OutcomeSchema = z.enum(["home", "draw", "away"]);
export type Outcome = z.infer<typeof OutcomeSchema>;

export const HistoricalResultSchema = z.object({
  matchId: z.string(),
  kickoff: IsoDateTime,
  competitionId: z.string(),
  homeTeamId: z.string(),
  awayTeamId: z.string(),
  score: z.object({ home: z.number().int(), away: z.number().int() }),
  probabilities: z.object({ home: Pct, draw: Pct, away: Pct }),
  expectedGoals: z.object({ home: z.number(), away: z.number() }),
  predicted: OutcomeSchema,
  actual: OutcomeSchema,
  hit: z.boolean(),
  /** multi-class Brier score, 0 (perfect) to 2 */
  brier: z.number().min(0).max(2),
  /** true when the projection was recalculated after the match with pre-match data only */
  retroactive: z.boolean().optional(),
});
export type HistoricalResult = z.infer<typeof HistoricalResultSchema>;

export const StandingRowSchema = z.object({
  teamId: z.string(),
  position: z.number().int(),
  played: z.number().int(),
  wins: z.number().int(),
  draws: z.number().int(),
  losses: z.number().int(),
  goalsFor: z.number().int(),
  goalsAgainst: z.number().int(),
  points: z.number().int(),
  /** most recent first, from this team's point of view */
  form: z.array(z.enum(["V", "E", "D"])),
});
export type StandingRow = z.infer<typeof StandingRowSchema>;

export const FeedMetaSchema = z.object({
  isDemo: z.boolean(),
  lastUpdated: IsoDateTime,
  today: IsoDate,
  timezone: z.string(),
  /** where the real numbers come from; absent in demo mode */
  sourceName: z.string().optional(),
});
export type FeedMeta = z.infer<typeof FeedMetaSchema>;

/** Result letter from one team's point of view. */
export type ResultLetter = "V" | "E" | "D";
