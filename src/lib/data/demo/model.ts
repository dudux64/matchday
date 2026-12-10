/**
 * Aggregations and the projection model. Pure functions over finished matches, so the same code
 * can later run over the matches that come from Supabase.
 */
import type { Projection, StatScope, TeamStatistics } from "@/lib/contracts";
import { LEAGUE_BY_ID } from "./catalog";
import { round } from "./rng";
import type { RawMatch } from "./world";

export type FinishedView = RawMatch; // a RawMatch already known to be finished before the cut-off

const BANDS = [15, 30, 45, 60, 75, 200];
const bandOf = (minute: number) => BANDS.findIndex((b) => minute <= b);

function perspective(m: RawMatch, teamId: string) {
  const isHome = m.homeTeamId === teamId;
  const own = isHome ? m.result.home : m.result.away;
  const opp = isHome ? m.result.away : m.result.home;
  return { isHome, own, opp };
}

export function resultFor(m: RawMatch, teamId: string): "V" | "E" | "D" {
  const { own, opp } = perspective(m, teamId);
  return own.goals > opp.goals ? "V" : own.goals === opp.goals ? "E" : "D";
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const share = (n: number, d: number) => (d ? n / d : null);
const r2 = (x: number | null) => (x === null ? null : round(x, 2));

export function aggregate(teamId: string, scope: StatScope, matches: RawMatch[]): TeamStatistics {
  const list = matches.filter((m) => {
    if (scope === "home") return m.homeTeamId === teamId;
    if (scope === "away") return m.awayTeamId === teamId;
    return true;
  });
  let wins = 0, draws = 0, losses = 0, gf = 0, ga = 0;
  let cs = 0, btts = 0, o15 = 0, o25 = 0, o35 = 0, fts = 0, c95 = 0, k45 = 0;
  const scored = [0, 0, 0, 0, 0, 0];
  const conceded = [0, 0, 0, 0, 0, 0];
  const cornersFor: number[] = [], cornersAgainst: number[] = [], cards: number[] = [], shots: number[] = [], sot: number[] = [];
  const poss: number[] = [], xg: number[] = [], xga: number[] = [];
  for (const m of list) {
    const { isHome, own, opp } = perspective(m, teamId);
    const res = resultFor(m, teamId);
    if (res === "V") wins++;
    else if (res === "E") draws++;
    else losses++;
    gf += own.goals;
    ga += opp.goals;
    const total = own.goals + opp.goals;
    if (opp.goals === 0) cs++;
    if (own.goals === 0) fts++;
    if (own.goals > 0 && opp.goals > 0) btts++;
    if (total > 1.5) o15++;
    if (total > 2.5) o25++;
    if (total > 3.5) o35++;
    if (own.corners + opp.corners > 9.5) c95++;
    if (own.yellowCards + opp.yellowCards + own.redCards + opp.redCards > 4.5) k45++;
    cornersFor.push(own.corners);
    cornersAgainst.push(opp.corners);
    cards.push(own.yellowCards + own.redCards);
    shots.push(own.shots);
    sot.push(own.shotsOnTarget);
    if (own.possession !== null) poss.push(own.possession);
    if (own.xg !== null && opp.xg !== null) {
      xg.push(own.xg);
      xga.push(opp.xg);
    }
    for (const g of m.result.goals) {
      const mine = (g.side === "home") === isHome;
      (mine ? scored : conceded)[bandOf(g.minute)]++;
    }
  }
  const n = list.length;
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
    pointsPct: n ? points / (n * 3) : null,
    avgGoalsFor: r2(n ? gf / n : null),
    avgGoalsAgainst: r2(n ? ga / n : null),
    avgCornersFor: r2(avg(cornersFor)),
    avgCornersAgainst: r2(avg(cornersAgainst)),
    avgCards: r2(avg(cards)),
    avgShots: r2(avg(shots)),
    avgShotsOnTarget: r2(avg(sot)),
    avgPossession: r2(avg(poss)),
    avgXg: r2(avg(xg)),
    avgXga: r2(avg(xga)),
    cleanSheetPct: share(cs, n),
    bttsPct: share(btts, n),
    over15Pct: share(o15, n),
    over25Pct: share(o25, n),
    over35Pct: share(o35, n),
    failedToScorePct: share(fts, n),
    corners95Pct: share(c95, n),
    cards45Pct: share(k45, n),
    goalsByBand: { scored, conceded },
  };
}

function poissonPmf(k: number, l: number) {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return (Math.exp(-l) * l ** k) / f;
}

/**
 * Independent Poisson model. Attack and defence ratings come from the matches each team played
 * before the cut-off (current season, topped up with last season when the sample is short),
 * shrunk towards the league average with a prior worth 5 matches.
 */
export function project(
  homeId: string,
  awayId: string,
  competitionId: string,
  history: { home: RawMatch[]; away: RawMatch[]; league: RawMatch[] },
): Projection {
  const league = LEAGUE_BY_ID.get(competitionId)!;
  const L = history.league;
  const leagueHome = L.length ? L.reduce((a, m) => a + m.result.home.goals, 0) / L.length : league.baseGoals * 0.55;
  const leagueAway = L.length ? L.reduce((a, m) => a + m.result.away.goals, 0) / L.length : league.baseGoals * 0.45;
  const PRIOR = 5;
  const rating = (teamId: string, ms: RawMatch[]) => {
    let gfH = 0, gaH = 0, nH = 0, gfA = 0, gaA = 0, nA = 0;
    for (const m of ms) {
      if (m.homeTeamId === teamId) {
        gfH += m.result.home.goals; gaH += m.result.away.goals; nH++;
      } else {
        gfA += m.result.away.goals; gaA += m.result.home.goals; nA++;
      }
    }
    // goals relative to what an average team would score/concede in the same venues
    const expFor = nH * leagueHome + nA * leagueAway;
    const expAgainst = nH * leagueAway + nA * leagueHome;
    const att = (gfH + gfA + PRIOR * 1 * ((leagueHome + leagueAway) / 2)) / (expFor + PRIOR * ((leagueHome + leagueAway) / 2));
    const def = (gaH + gaA + PRIOR * ((leagueHome + leagueAway) / 2)) / (expAgainst + PRIOR * ((leagueHome + leagueAway) / 2));
    return { att, def, n: nH + nA };
  };
  const h = rating(homeId, history.home);
  const a = rating(awayId, history.away);
  const lh = Math.max(0.15, leagueHome * h.att * a.def);
  const la = Math.max(0.1, leagueAway * a.att * h.def);

  const N = 6;
  const matrix: number[][] = [];
  let pH = 0, pD = 0, pA = 0, o15 = 0, o25 = 0, o35 = 0, btts = 0;
  const totals = [0, 0, 0, 0, 0, 0, 0];
  const top: { home: number; away: number; p: number }[] = [];
  // compute on 0..10 for the sums, keep 0..5 for display
  for (let i = 0; i <= 10; i++) {
    for (let j = 0; j <= 10; j++) {
      const p = poissonPmf(i, lh) * poissonPmf(j, la);
      if (i < N && j < N) {
        matrix[i] ??= [];
        matrix[i][j] = p;
        top.push({ home: i, away: j, p });
      }
      if (i > j) pH += p;
      else if (i === j) pD += p;
      else pA += p;
      if (i + j > 1.5) o15 += p;
      if (i + j > 2.5) o25 += p;
      if (i + j > 3.5) o35 += p;
      if (i > 0 && j > 0) btts += p;
      totals[Math.min(6, i + j)] += p;
    }
  }
  const sum = pH + pD + pA;
  top.sort((x, y) => y.p - x.p);
  // 80% central interval of total goals
  let acc = 0, lo = -1, hi = 6;
  for (let k = 0; k <= 6; k++) {
    acc += totals[k] / sum;
    if (lo < 0 && acc >= 0.1) lo = k;
    if (acc >= 0.9) {
      hi = k;
      break;
    }
  }
  lo = Math.max(0, lo);

  const homeCorners = history.home.length ? history.home.reduce((s, m) => s + (m.homeTeamId === homeId ? m.result.home.corners : m.result.away.corners), 0) / history.home.length : null;
  const awayCorners = history.away.length ? history.away.reduce((s, m) => s + (m.homeTeamId === awayId ? m.result.home.corners : m.result.away.corners), 0) / history.away.length : null;
  const homeCards = history.home.length ? history.home.reduce((s, m) => s + (m.homeTeamId === homeId ? m.result.home.yellowCards + m.result.home.redCards : m.result.away.yellowCards + m.result.away.redCards), 0) / history.home.length : null;
  const awayCards = history.away.length ? history.away.reduce((s, m) => s + (m.homeTeamId === awayId ? m.result.home.yellowCards + m.result.home.redCards : m.result.away.yellowCards + m.result.away.redCards), 0) / history.away.length : null;

  const minN = Math.min(h.n, a.n);
  const confidence = minN < 6 ? "baixa" : minN < 14 ? "média" : "alta";
  const limitations = [
    "O modelo trata os gols de cada equipe como independentes; empates com poucos gols tendem a ser subestimados.",
    "Não considera escalação, desfalques, calendário ou motivação; esses fatores aparecem só na leitura qualitativa.",
    `Base: ${h.n} jogos do mandante e ${a.n} do visitante; amostras pequenas puxam as forças para a média da liga.`,
  ];
  if (!league.coverage.xg) limitations.push("Esta competição não fornece xG; a força ofensiva usa apenas gols marcados.");

  return {
    method: "poisson-independente",
    basedOnMatches: { home: h.n, away: a.n },
    expectedGoals: { home: round(lh, 2), away: round(la, 2) },
    outcome: { home: round(pH / sum, 4), draw: round(pD / sum, 4), away: round(pA / sum, 4) },
    over15: round(o15, 4),
    over25: round(o25, 4),
    over35: round(o35, 4),
    btts: round(btts, 4),
    scoreMatrix: matrix.map((row) => row.map((p) => round(p, 4))),
    topScores: top.slice(0, 5).map((t) => ({ ...t, p: round(t.p, 4) })),
    totalGoals: totals.map((p) => round(p, 4)),
    totalGoals80: [lo, hi],
    expectedCorners: homeCorners !== null && awayCorners !== null ? { home: round(homeCorners, 1), away: round(awayCorners, 1) } : null,
    expectedCards: homeCards !== null && awayCards !== null ? { home: round(homeCards, 1), away: round(awayCards, 1) } : null,
    confidence,
    limitations,
  };
}
