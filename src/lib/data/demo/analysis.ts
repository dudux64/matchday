/**
 * Demo stand-in for the AI analysis. It writes from the same numbers the screen shows, with fixed
 * rules, so every sentence can be checked against the statistics. The real version will come from
 * a language model through the backend; the contract (MatchAnalysis) stays the same.
 */
import { pick, rng } from "./rng";
import type { MatchAnalysis, Projection, Team, TeamStatistics } from "@/lib/contracts";

const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)}%`);
const dec = (x: number | null, d = 1) => (x === null ? "—" : x.toFixed(d).replace(".", ","));

type Input = {
  matchId: string;
  home: Team;
  away: Team;
  homeAll: TeamStatistics;
  awayAll: TeamStatistics;
  homeAtHome: TeamStatistics;
  awayAway: TeamStatistics;
  homeForm: string[]; // last five, most recent first: V/E/D
  awayForm: string[];
  h2h: { homeWins: number; draws: number; awayWins: number; n: number };
  absences: { home: number; away: number; homeKey: string[]; awayKey: string[] };
  projection: Projection;
  competitionName: string;
  round: number | null;
  generatedAt: string;
  sourceIds: string[];
  hasXg: boolean;
  generator?: string;
  isDemo?: boolean;
};

function formLine(name: string, form: string[]) {
  const w = form.filter((f) => f === "V").length;
  const d = form.filter((f) => f === "E").length;
  const l = form.filter((f) => f === "D").length;
  return `${name} chega com ${w} ${w === 1 ? "vitória" : "vitórias"}, ${d} ${d === 1 ? "empate" : "empates"} e ${l} ${l === 1 ? "derrota" : "derrotas"} nos últimos ${form.length === 1 ? "jogo" : `${form.length} jogos`}`;
}

function strengths(t: Team, all: TeamStatistics, venue: TeamStatistics, venueLabel: string, hasXg: boolean) {
  const out: string[] = [];
  if ((venue.pointsPct ?? 0) >= 0.6) out.push(`Aproveitamento de ${pct(venue.pointsPct)} ${venueLabel}.`);
  if ((all.avgGoalsFor ?? 0) >= 1.6) out.push(`Ataque produtivo: ${dec(all.avgGoalsFor, 2)} gols por jogo na temporada.`);
  if ((all.cleanSheetPct ?? 0) >= 0.35) out.push(`Defesa sólida: não sofreu gols em ${pct(all.cleanSheetPct)} das partidas.`);
  if (hasXg && all.avgXg !== null && all.avgXga !== null && all.avgXg - all.avgXga > 0.35)
    out.push(`Cria mais do que cede: xG de ${dec(all.avgXg, 2)} contra ${dec(all.avgXga, 2)} por jogo.`);
  if ((all.avgShotsOnTarget ?? 0) >= 5) out.push(`Finaliza com frequência no alvo (${dec(all.avgShotsOnTarget)} chutes no gol por jogo).`);
  if (!out.length) out.push(`Regularidade: ${t.shortName} raramente sai de campo goleado (${dec(all.avgGoalsAgainst, 2)} gols sofridos por jogo).`);
  return out.slice(0, 3);
}

function weaknesses(t: Team, all: TeamStatistics, venue: TeamStatistics, venueLabel: string) {
  const out: string[] = [];
  if ((venue.pointsPct ?? 1) <= 0.4) out.push(`Aproveitamento baixo ${venueLabel}: ${pct(venue.pointsPct)}.`);
  if ((all.avgGoalsAgainst ?? 0) >= 1.5) out.push(`Sofre ${dec(all.avgGoalsAgainst, 2)} gols por jogo.`);
  if ((all.failedToScorePct ?? 0) >= 0.3) out.push(`Passou em branco em ${pct(all.failedToScorePct)} dos jogos.`);
  const band = all.goalsByBand?.conceded;
  const late = band ? band[4] + band[5] : 0;
  const totalConceded = band ? band.reduce((a, b) => a + b, 0) : 0;
  if (band && totalConceded >= 6 && late / totalConceded >= 0.42) out.push(`Cede muito no fim: ${late} de ${totalConceded} gols sofridos saíram depois dos 60 minutos.`);
  if ((all.avgCards ?? 0) >= 2.4) out.push(`Indisciplina: ${dec(all.avgCards)} cartões por jogo.`);
  if (!out.length) out.push(`Sem fragilidade evidente nos números; ${t.shortName} oscila pouco entre casa e fora.`);
  return out.slice(0, 3);
}

export function writeAnalysis(i: Input): MatchAnalysis {
  const p = i.projection;
  const fav = p.outcome.home > p.outcome.away + 0.1 ? i.home : p.outcome.away > p.outcome.home + 0.1 ? i.away : null;
  const favP = fav === i.home ? p.outcome.home : fav === i.away ? p.outcome.away : null;
  const totalXg = p.expectedGoals.home + p.expectedGoals.away;
  const tempo = totalXg >= 3 ? "aberto, com tendência a muitos gols" : totalXg <= 2.2 ? "travado, com poucos gols esperados" : "equilibrado em volume de gols";

  // Headline: every template is true for the numbers it is picked for; the match id only chooses between true ones.
  const r = rng(`headline:${i.matchId}`);
  const other = fav === i.home ? i.away : i.home;
  const headlines: string[] =
    fav && favP !== null && favP >= 0.6
      ? [
          `${fav.shortName} chega como favorito claro`,
          `Números apontam para ${fav.shortName}, com ${pct(favP)} de chance`,
          `${other.shortName} precisa contrariar a projeção contra ${fav.shortName}`,
        ]
      : fav
        ? [
            `${fav.shortName} aparece à frente, mas sem margem para descuido`,
            `Leve vantagem para ${fav.shortName} em jogo de margem curta`,
            `${fav.shortName} tem o favoritismo, ${other.shortName} tem argumentos`,
          ]
        : [
            `Confronto parelho entre ${i.home.shortName} e ${i.away.shortName}`,
            `Equilíbrio nas probabilidades entre ${i.home.shortName} e ${i.away.shortName}`,
            `Sem favorito definido: ${i.home.shortName} e ${i.away.shortName} se equivalem nos números`,
          ];
  if (totalXg >= 3.1) headlines.push(`Jogo projetado para muitos gols entre ${i.home.shortName} e ${i.away.shortName}`);
  if (totalXg <= 2.1) headlines.push(`Poucos gols esperados entre ${i.home.shortName} e ${i.away.shortName}`);
  const headline = pick(r, headlines);

  const summary = fav
    ? `O modelo dá ${pct(favP)} de chance de vitória para ${fav.shortName}, com ${dec(p.expectedGoals.home, 2)} gols esperados para o mandante e ${dec(p.expectedGoals.away, 2)} para o visitante. O cenário projetado é de um jogo ${tempo}.`
    : `As probabilidades ficam próximas (${pct(p.outcome.home)} mandante, ${pct(p.outcome.draw)} empate, ${pct(p.outcome.away)} visitante). O cenário projetado é de um jogo ${tempo}.`;

  const context = [
    i.round ? `${i.competitionName}, rodada ${i.round}.` : `${i.competitionName}.`,
    `${formLine(i.home.shortName, i.homeForm)}; ${formLine(i.away.shortName, i.awayForm)}.`,
    i.h2h.n
      ? `Nos últimos ${i.h2h.n} confrontos diretos: ${i.h2h.homeWins} ${i.h2h.homeWins === 1 ? "vitória" : "vitórias"} do ${i.home.shortName}, ${i.h2h.draws} ${i.h2h.draws === 1 ? "empate" : "empates"} e ${i.h2h.awayWins} do ${i.away.shortName}.`
      : "Não há confrontos diretos entre os dois nos dados disponíveis.",
  ];

  const trends: string[] = [];
  if ((i.homeAtHome.over25Pct ?? 0) >= 0.6) trends.push(`${pct(i.homeAtHome.over25Pct)} dos jogos do ${i.home.shortName} em casa tiveram mais de 2,5 gols.`);
  if ((i.awayAway.bttsPct ?? 0) >= 0.55) trends.push(`Ambos marcaram em ${pct(i.awayAway.bttsPct)} das partidas do ${i.away.shortName} fora de casa.`);
  if ((i.homeAll.corners95Pct ?? 0) >= 0.55) trends.push(`${pct(i.homeAll.corners95Pct)} dos jogos do ${i.home.shortName} passaram de 9,5 escanteios.`);
  if ((i.awayAll.cards45Pct ?? 0) >= 0.45) trends.push(`${pct(i.awayAll.cards45Pct)} dos jogos do ${i.away.shortName} tiveram mais de 4,5 cartões.`);
  if ((i.homeAtHome.cleanSheetPct ?? 0) >= 0.4) trends.push(`${i.home.shortName} não sofreu gols em ${pct(i.homeAtHome.cleanSheetPct)} dos jogos em casa.`);
  if (!trends.length) trends.push("Nenhuma tendência de evento passa de 55% nas amostras atuais; os números ficam perto da média da liga.");

  const swing: string[] = [];
  if (i.absences.home) swing.push(`${i.home.shortName} tem ${i.absences.home} ${i.absences.home === 1 ? "desfalque" : "desfalques"}${i.absences.homeKey.length ? `, entre eles ${i.absences.homeKey.join(" e ")}` : ""}.`);
  if (i.absences.away) swing.push(`${i.away.shortName} tem ${i.absences.away} ${i.absences.away === 1 ? "desfalque" : "desfalques"}${i.absences.awayKey.length ? `, entre eles ${i.absences.awayKey.join(" e ")}` : ""}.`);
  swing.push("Um gol cedo muda o plano de jogo: o modelo não ajusta as probabilidades durante a partida.");
  if (p.confidence !== "alta") swing.push(`Confiança ${p.confidence}: a amostra ainda é curta e um resultado isolado pesa nas médias.`);

  const conclusion = fav
    ? `Os números apontam ${fav.shortName} como mais provável vencedor, mas ${pct(1 - (favP ?? 0))} de chance de outro resultado não é pouco. O placar mais provável é ${p.topScores[0].home}–${p.topScores[0].away} (${pct(p.topScores[0].p)}), e o total de gols deve ficar entre ${p.totalGoals80[0]} e ${p.totalGoals80[1]} em 8 de cada 10 cenários.`
    : `Sem favorito claro. O placar mais provável é ${p.topScores[0].home}–${p.topScores[0].away} (${pct(p.topScores[0].p)}), e o total de gols deve ficar entre ${p.totalGoals80[0]} e ${p.totalGoals80[1]} em 8 de cada 10 cenários.`;

  return {
    matchId: i.matchId,
    generatedAt: i.generatedAt,
    generator: i.generator ?? "Modelo de texto por regras (demonstração)",
    isDemo: i.isDemo ?? true,
    headline,
    summary,
    context,
    strengths: {
      home: strengths(i.home, i.homeAll, i.homeAtHome, "em casa", i.hasXg),
      away: strengths(i.away, i.awayAll, i.awayAway, "fora de casa", i.hasXg),
    },
    weaknesses: {
      home: weaknesses(i.home, i.homeAll, i.homeAtHome, "em casa"),
      away: weaknesses(i.away, i.awayAll, i.awayAway, "fora de casa"),
    },
    trends: trends.slice(0, 4),
    swingFactors: swing,
    conclusion,
    sourceIds: i.sourceIds,
    projection: p,
  };
}
