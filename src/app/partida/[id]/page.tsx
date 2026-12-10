import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import path from "node:path";
import { MatchView } from "@/views/match/match-view";

export const metadata: Metadata = { title: "Análise da partida" };

/**
 * Static export only (GitHub Pages): one page per match that has a projection, plus every match
 * from 30 days back to 14 days ahead. The normal server build renders any id on demand, but Cache
 * Components requires at least one param at build time, so it gets the first match of the feed.
 */
export function generateStaticParams(): { id: string }[] {
  const file = path.join(process.cwd(), "public", "data", "feed.json");
  const feed = JSON.parse(readFileSync(file, "utf8")) as {
    generatedAt: string;
    matches: { id: string; kickoff: string }[];
    projections: Record<string, unknown>;
  };
  if (process.env.MATCHDAY_EXPORT !== "1") return feed.matches.slice(0, 1).map((m) => ({ id: m.id }));
  const ref = Date.parse(feed.generatedAt);
  const from = ref - 30 * 86_400_000;
  const to = ref + 14 * 86_400_000;
  return feed.matches
    .filter((m) => m.id in feed.projections || (Date.parse(m.kickoff) >= from && Date.parse(m.kickoff) <= to))
    .map((m) => ({ id: m.id }));
}

export default function Page() {
  return <MatchView />;
}
