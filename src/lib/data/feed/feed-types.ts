/**
 * Shape of public/data/feed.json, written every day by the Python collector (pipeline/export_feed.py).
 * Validated once when loaded; after that the repository trusts it.
 */
import { z } from "zod";
import { CompetitionSchema, IsoDateTime, MatchSchema, StandingRowSchema, TeamSchema } from "@/lib/contracts";

const Pct = z.number().min(0).max(1);

export const FeedProjectionSchema = z.object({
  outcome: z.object({ home: Pct, draw: Pct, away: Pct }),
  /** expected goals of the Poisson part of the model */
  lambda: z.object({ home: z.number().positive(), away: z.number().positive() }),
  basedOnMatches: z.object({ home: z.number().int(), away: z.number().int() }),
  generatedAt: IsoDateTime.nullable(),
  dataCutoff: IsoDateTime,
  retroactive: z.boolean(),
});
export type FeedProjection = z.infer<typeof FeedProjectionSchema>;

export const FeedSchema = z.object({
  version: z.literal(1),
  generatedAt: IsoDateTime,
  lastUpdated: IsoDateTime,
  source: z.object({ name: z.string(), url: z.string().url() }),
  model: z.string(),
  competitions: z.array(CompetitionSchema),
  teams: z.array(TeamSchema),
  matches: z.array(MatchSchema),
  standings: z.record(z.string(), z.array(StandingRowSchema)),
  projections: z.record(z.string(), FeedProjectionSchema),
});
export type Feed = z.infer<typeof FeedSchema>;
