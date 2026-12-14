import type { Match, Projection, Team } from "@/lib/contracts";

export type PickKind = "vitoria-mandante" | "vitoria-visitante" | "mais-25" | "ambos-marcam";
export type PickResult = "acertou" | "errou" | "pendente";

export type BingoPick = {
  match: Match;
  kind: PickKind;
  label: string;
  probability: number;
  result: PickResult;
};

/** Whether a pick came true. A match that has not finished, or has no score, is still pending. */
export function pickResult(kind: PickKind, match: Match): PickResult {
  if (match.status !== "finished" || !match.score) return "pendente";
  const { home, away } = match.score;
  const ok =
    kind === "vitoria-mandante" ? home > away :
    kind === "vitoria-visitante" ? away > home :
    kind === "mais-25" ? home + away >= 3 :
    home >= 1 && away >= 1;
  return ok ? "acertou" : "errou";
}

/**
 * A mixed card: the model's strongest win, over 2.5 and both-teams-score selections, taken in turns
 * so one market does not fill the card. One pick per match keeps the combined chance honest, since
 * picks from the same match are correlated. Only selections the model rates 50% or more get in.
 */
export function buildBingo(matches: Match[], proj: Record<string, Projection>, teams: Map<string, Team>, size = 5): BingoPick[] {
  const markets: Omit<BingoPick, "result">[][] = [[], [], []];
  for (const m of matches) {
    const p = proj[m.id];
    if (!p) continue;
    const home = teams.get(m.homeTeamId)?.shortName ?? "Mandante";
    const away = teams.get(m.awayTeamId)?.shortName ?? "Visitante";
    markets[0].push(
      p.outcome.home >= p.outcome.away
        ? { match: m, kind: "vitoria-mandante", label: `Vitória do ${home}`, probability: p.outcome.home }
        : { match: m, kind: "vitoria-visitante", label: `Vitória do ${away}`, probability: p.outcome.away },
    );
    markets[1].push({ match: m, kind: "mais-25", label: "Mais de 2,5 gols", probability: p.over25 });
    markets[2].push({ match: m, kind: "ambos-marcam", label: "Ambos marcam", probability: p.btts });
  }
  const queues = markets.map((q) => q.filter((c) => c.probability >= 0.5).sort((a, b) => b.probability - a.probability));
  const used = new Set<string>();
  const picks: BingoPick[] = [];
  for (let turn = 0; picks.length < size && queues.some((q) => q.length); turn++) {
    const q = queues[turn % queues.length];
    while (q.length && used.has(q[0].match.id)) q.shift();
    const c = q.shift();
    if (!c) continue;
    used.add(c.match.id);
    picks.push({ ...c, result: pickResult(c.kind, c.match) });
  }
  return picks.sort((a, b) => a.match.kickoff.localeCompare(b.match.kickoff));
}

/** Chance of every pick coming true, treating different matches as independent. */
export function combinedChance(picks: { probability: number }[]) {
  return picks.reduce((acc, p) => acc * p.probability, 1);
}

export type BingoDay = { date: string; picks: BingoPick[] };

/** Totals of the decided picks of several days: how many came true, and what the model expected. */
export function bingoTally(days: BingoDay[]) {
  const decided = days.flatMap((d) => d.picks).filter((p) => p.result !== "pendente");
  const hits = decided.filter((p) => p.result === "acertou").length;
  const expected = decided.length ? decided.reduce((s, p) => s + p.probability, 0) / decided.length : null;
  const closed = days.filter((d) => d.picks.length >= 2 && d.picks.every((p) => p.result !== "pendente"));
  const full = closed.filter((d) => d.picks.every((p) => p.result === "acertou")).length;
  return { decided: decided.length, hits, rate: decided.length ? hits / decided.length : null, expected, cards: closed.length, fullCards: full };
}
