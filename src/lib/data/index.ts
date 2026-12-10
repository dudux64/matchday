import { DemoRepository } from "./demo/demo-repository";
import { FeedRepository } from "./feed/feed-repository";
import type { MatchdayRepository } from "./repository";

/**
 * Swap point. Default: real data from public/data/feed.json, written daily by the Python collector
 * (pipeline/run.py). NEXT_PUBLIC_DATA_SOURCE=demo brings back the fictional leagues (e2e tests use it).
 */
export const DATA_SOURCE: "feed" | "demo" = process.env.NEXT_PUBLIC_DATA_SOURCE === "demo" ? "demo" : "feed";
export const repository: MatchdayRepository = DATA_SOURCE === "demo" ? new DemoRepository() : new FeedRepository();

export type { MatchdayRepository, TeamStatsQuery, HistoryQuery, PointsTimelineEntry } from "./repository";
export { todayISO, addDays, TIMEZONE } from "./demo/world";
