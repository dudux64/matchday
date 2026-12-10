/**
 * Data smoke test, no browser. Checks both repositories:
 *  - demo: the fictional leagues still work (the e2e tests run on them);
 *  - feed: public/data/feed.json, written by the Python collector, loads and answers sensibly.
 * Exits with code 1 on the first broken expectation.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { addDays, todayISO } from "@/lib/data";
import { DemoRepository } from "@/lib/data/demo/demo-repository";
import { FeedRepository } from "@/lib/data/feed/feed-repository";
import type { MatchdayRepository } from "@/lib/data/repository";

process.env.NEXT_PUBLIC_DEMO_LATENCY = "0";

function check(ok: unknown, what: string) {
  if (!ok) {
    console.error(`FALHOU: ${what}`);
    process.exit(1);
  }
  console.log(`ok  ${what}`);
}

const sums1 = (o: { home: number; draw: number; away: number }) => Math.abs(o.home + o.draw + o.away - 1) < 0.01;

async function common(name: string, repo: MatchdayRepository, standingsId: string) {
  const t = todayISO();
  let first: string | null = null;
  for (let d = 0; d <= 7 && !first; d++) {
    const ms = await repo.getMatchesByDate(addDays(t, d));
    const withProj = await repo.getProjections(ms.map((m) => m.id));
    first = ms.find((m) => withProj[m.id])?.id ?? null;
  }
  check(first, `${name}: há jogo com projeção nos próximos 7 dias`);
  const p = (await repo.getProjection(first!))!;
  check(sums1(p.outcome), `${name}: probabilidades somam 100%`);
  check(p.topScores.length > 0 && p.totalGoals80[0] <= p.totalGoals80[1], `${name}: placares e faixa de gols`);
  const a = await repo.getMatchAnalysis(first!);
  check(a && a.headline.length > 10 && !/null|undefined|NaN/.test(a.headline + a.summary + a.conclusion), `${name}: análise sem "null/undefined/NaN"`);
  const h = await repo.getHistory({ from: addDays(t, -60), to: t });
  check(h.length > 0 && h.every((x) => x.brier >= 0 && x.brier <= 2), `${name}: histórico com Brier válido (${h.length} jogos)`);
  console.log(`    acerto ${(h.filter((x) => x.hit).length / h.length).toFixed(3)}, Brier médio ${(h.reduce((s, x) => s + x.brier, 0) / h.length).toFixed(3)}`);
  const st = await repo.getStandings(standingsId);
  check(st.length > 0 && st[0].position === 1, `${name}: classificação de ${standingsId}`);
  return first!;
}

(async () => {
  await common("demo", new DemoRepository(), "liga-nacional");

  (globalThis as { __MATCHDAY_FEED__?: unknown }).__MATCHDAY_FEED__ = JSON.parse(readFileSync(join(process.cwd(), "public/data/feed.json"), "utf8"));
  const feed: MatchdayRepository = new FeedRepository();
  const meta = await feed.getMeta();
  check(meta.isDemo === false, "feed: marcado como dado real");
  const id = await common("feed", feed, "BSA");
  const m = (await feed.getMatch(id))!;
  const stats = await feed.getTeamStatistics(m.homeTeamId, { scope: "overall", before: m.kickoff });
  check(stats.avgCornersFor === null && stats.avgCards === null && stats.avgXg === null && stats.avgPossession === null, "feed: escanteio/cartão/xG/posse ficam vazios, nunca zero");
  check((await feed.getSquad(m.homeTeamId)).length === 0 && (await feed.getProbableLineup(m.id, m.homeTeamId)) === null, "feed: sem elenco nem escalação inventados");
  const past = await feed.getTeamMatches(m.homeTeamId, { status: "finished", before: m.kickoff });
  check(past.length > 0 && past.every((x) => Date.parse(x.kickoff) < Date.parse(m.kickoff) && x.score), "feed: jogos encerrados antes do apito, todos com placar");
  const search = await feed.search("arsenal");
  check(search.teams.some((t) => t.shortName === "Arsenal"), "feed: busca encontra Arsenal");
  console.log("tudo certo");
})();
