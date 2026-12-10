/**
 * Pure functions over real matches: team aggregates and the full projection built from the frozen
 * model output. Only goals exist in the free source, so every other statistic is null.
 */
import type { Match, Projection, StatScope, TeamStatistics } from "@/lib/contracts";
import type { FeedProjection } from "./feed-types";

const round = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;

export function resultFor(m: Match, teamId: string): "V" | "E" | "D" {
  const own = m.homeTeamId === teamId ? m.score!.home : m.score!.away;
  const opp = m.homeTeamId === teamId ? m.score!.away : m.score!.home;
  return own > opp ? "V" : own === opp ? "E" : "D";
}

/** `matches` must be finished matches of the team. */
export function aggregate(teamId: string, scope: StatScope, matches: Match[]): TeamStatistics {
  const list = matches.filter((m) => (scope === "home" ? m.homeTeamId === teamId : scope === "away" ? m.awayTeamId === teamId : true));
  let wins = 0, draws = 0, losses = 0, gf = 0, ga = 0, cs = 0, fts = 0, btts = 0, o15 = 0, o25 = 0, o35 = 0;
  for (const m of list) {
    const own = m.homeTeamId === teamId ? m.score!.home : m.score!.away;
    const opp = m.homeTeamId === teamId ? m.score!.away : m.score!.home;
    if (own > opp) wins++;
    else if (own === opp) draws++;
    else losses++;
    gf += own;
    ga += opp;
    if (opp === 0) cs++;
    if (own === 0) fts++;
    if (own > 0 && opp > 0) btts++;
    const t = own + opp;
    if (t > 1.5) o15++;
    if (t > 2.5) o25++;
    if (t > 3.5) o35++;
  }
  const n = list.length;
  const share = (k: number) => (n ? k / n : null);
  const points = wins * 3 + draws;
  return {
    teamId,
    scope,
    sampleSize: n,
    wins,
    draws,
    losses,
    goalsFor: gf,
    goalsAgainst: ga,
    points,
    pointsPct: n ? points / (3 * n) : null,
    avgGoalsFor: n ? round(gf / n, 2) : null,
    avgGoalsAgainst: n ? round(ga / n, 2) : null,
    avgCornersFor: null,
    avgCornersAgainst: null,
    avgCards: null,
    avgShots: null,
    avgShotsOnTarget: null,
    avgPossession: null,
    avgXg: null,
    avgXga: null,
    cleanSheetPct: share(cs),
    bttsPct: share(btts),
    over15Pct: share(o15),
    over25Pct: share(o25),
    over35Pct: share(o35),
    failedToScorePct: share(fts),
    corners95Pct: null,
    cards45Pct: null,
    goalsByBand: null,
  };
}

function pmf(k: number, l: number) {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return (Math.exp(-l) * l ** k) / f;
}

/**
 * Score grid from the Poisson rates, rescaled so that the home/draw/away regions add up to the
 * frozen outcome (the average of Poisson and Elo). Grid, markets and outcome stay consistent.
 */
export function expandProjection(p: FeedProjection): Projection {
  const M = 10;
  const grid: number[][] = [];
  let total = 0;
  for (let i = 0; i <= M; i++) {
    grid[i] = [];
    for (let j = 0; j <= M; j++) total += grid[i][j] = pmf(i, p.lambda.home) * pmf(j, p.lambda.away);
  }
  const region = { home: 0, draw: 0, away: 0 };
  for (let i = 0; i <= M; i++) for (let j = 0; j <= M; j++) region[i > j ? "home" : i === j ? "draw" : "away"] += grid[i][j] / total;
  const scale = {
    home: region.home ? p.outcome.home / region.home : 0,
    draw: region.draw ? p.outcome.draw / region.draw : 0,
    away: region.away ? p.outcome.away / region.away : 0,
  };
  let o15 = 0, o25 = 0, o35 = 0, btts = 0, eh = 0, ea = 0, mass = 0;
  const totals = [0, 0, 0, 0, 0, 0, 0];
  const top: { home: number; away: number; p: number }[] = [];
  for (let i = 0; i <= M; i++) {
    for (let j = 0; j <= M; j++) {
      const q = (grid[i][j] / total) * scale[i > j ? "home" : i === j ? "draw" : "away"];
      grid[i][j] = q;
      mass += q;
      eh += i * q;
      ea += j * q;
      if (i + j > 1.5) o15 += q;
      if (i + j > 2.5) o25 += q;
      if (i + j > 3.5) o35 += q;
      if (i > 0 && j > 0) btts += q;
      totals[Math.min(6, i + j)] += q;
      if (i < 6 && j < 6) top.push({ home: i, away: j, p: q });
    }
  }
  top.sort((a, b) => b.p - a.p);
  let acc = 0, lo = -1, hi = 6;
  for (let k = 0; k <= 6; k++) {
    acc += totals[k] / mass;
    if (lo < 0 && acc >= 0.1) lo = k;
    if (acc >= 0.9) {
      hi = k;
      break;
    }
  }
  const minN = Math.min(p.basedOnMatches.home, p.basedOnMatches.away);
  const limitations = [
    "Probabilidades: média de um modelo de Poisson (força de ataque e defesa) com um rating Elo, calculados só com jogos anteriores.",
    "O modelo não considera escalação, desfalques, calendário ou motivação.",
    `Base: ${p.basedOnMatches.home} jogos do mandante e ${p.basedOnMatches.away} do visitante nesta competição; amostras pequenas puxam as forças para a média.`,
    "A fonte gratuita não traz xG nem finalizações; a força ofensiva usa apenas gols.",
  ];
  if (p.retroactive) limitations.unshift("Esta projeção foi recalculada depois do jogo, usando só os dados que existiam antes do apito. Não foi publicada antes.");
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  return {
    method: "poisson-elo",
    retroactive: p.retroactive,
    generatedAt: p.generatedAt,
    basedOnMatches: p.basedOnMatches,
    expectedGoals: { home: round(eh / mass, 2), away: round(ea / mass, 2) },
    outcome: p.outcome,
    over15: clamp(round(o15 / mass, 4)),
    over25: clamp(round(o25 / mass, 4)),
    over35: clamp(round(o35 / mass, 4)),
    btts: clamp(round(btts / mass, 4)),
    scoreMatrix: grid.slice(0, 6).map((row) => row.slice(0, 6).map((q) => clamp(round(q / mass, 4)))),
    topScores: top.slice(0, 5).map((t) => ({ ...t, p: clamp(round(t.p / mass, 4)) })),
    totalGoals: totals.map((q) => clamp(round(q / mass, 4))),
    totalGoals80: [Math.max(0, lo), hi],
    expectedCorners: null,
    expectedCards: null,
    confidence: minN < 6 ? "baixa" : minN < 14 ? "média" : "alta",
    limitations,
  };
}
