"use client";

import { useNow } from "@/lib/client-state";
import { ArrowRight } from "lucide-react";
import { EmptyState, Figures, Loading, Panel, Skel } from "@/components/md/blocks";
import { fmtInt, fmtNum, fmtPct, fmtTime } from "@/lib/format";
import { useAnalysis, useStandings, useTeamStats } from "@/lib/queries";
import { cn } from "cn";
import type { MatchCtx } from "./context";
import { Kind, MirrorRow, TeamsLegend } from "./shared";

export function OverviewTab({ match, home, away, comp, projection: p, goTo }: MatchCtx) {
  const analysis = useAnalysis(match.id);
  const now = useNow();
  const published = analysis.data && Date.parse(analysis.data.generatedAt) <= now;
  const hs = useTeamStats(match.homeTeamId, { scope: "overall", before: match.kickoff });
  const as = useTeamStats(match.awayTeamId, { scope: "overall", before: match.kickoff });
  const table = useStandings(match.competitionId);
  const pos = (id: string) => table.data?.find((r) => r.teamId === id);
  const finished = match.status === "finished" && match.score;
  const actual = finished ? (match.score!.home > match.score!.away ? "home" : match.score!.home === match.score!.away ? "draw" : "away") : null;
  const predicted = p ? (p.outcome.home >= p.outcome.draw && p.outcome.home >= p.outcome.away ? "home" : p.outcome.away >= p.outcome.draw ? "away" : "draw") : null;
  const outcomeName = (o: string | null) => (o === "home" ? `vitória do ${home?.shortName}` : o === "away" ? `vitória do ${away?.shortName}` : "empate");

  return (
    <div className="flex flex-col gap-5">
      {p ? (
        <Figures
          items={[
            { label: "Gols esperados", value: `${fmtNum(p.expectedGoals.home, 2)}–${fmtNum(p.expectedGoals.away, 2)}`, sub: <Kind kind="estimado" /> },
            { label: "Mais de 2,5 gols", value: fmtPct(p.over25), sub: <Kind kind="estimado" /> },
            { label: "Ambos marcam", value: fmtPct(p.btts), sub: <Kind kind="estimado" /> },
            { label: "Placar mais provável", value: `${p.topScores[0].home}–${p.topScores[0].away}`, sub: <span className="num">{fmtPct(p.topScores[0].p)} de chance</span> },
          ]}
        />
      ) : (
        <Skel className="h-[90px] rounded-lg" />
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-5">
          <Panel title="Resumo da análise" aside={analysis.data?.isDemo ? <span>Demonstração</span> : undefined}>
            {analysis.isPending ? (
              <Loading rows={3} />
            ) : !analysis.data ? (
              <EmptyState title="Análise indisponível" />
            ) : !published ? (
              <EmptyState title="Ainda não publicada" hint={`A análise sai às ${fmtTime(analysis.data.generatedAt)} do dia do jogo. As projeções do modelo já estão disponíveis.`} action={<button type="button" onClick={() => goTo("projecoes")} className="h-8 rounded-md border border-rule px-3 text-[13px] font-medium hover:bg-raised">Ver projeções</button>} />
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-[16px] font-semibold leading-6 text-ink">{analysis.data.headline}</p>
                <p className="max-w-[68ch] text-[14px] leading-6 text-subtle">{analysis.data.summary}</p>
                <p className="max-w-[68ch] text-[14px] leading-6 text-subtle">{analysis.data.conclusion}</p>
                <button type="button" onClick={() => goTo("analise")} className="inline-flex w-fit items-center gap-1 text-[13px] font-medium text-brand hover:underline">
                  Ler análise completa <ArrowRight className="size-3.5" />
                </button>
              </div>
            )}
          </Panel>

          <Panel title="Comparativo da temporada" aside={hs.data && as.data ? <span className="num">{hs.data.sampleSize} e {as.data.sampleSize} jogos</span> : null}>
            <TeamsLegend home={home} away={away} className="mb-1" />
            {hs.isPending || as.isPending ? (
              <Loading rows={6} />
            ) : hs.data && as.data ? (
              <div className="divide-y divide-rule">
                <MirrorRow label="Aproveitamento" home={hs.data.pointsPct} away={as.data.pointsPct} format={(n) => fmtPct(n)} />
                <MirrorRow label="Gols marcados por jogo" home={hs.data.avgGoalsFor} away={as.data.avgGoalsFor} format={(n) => fmtNum(n, 2)} />
                <MirrorRow label="Gols sofridos por jogo" home={hs.data.avgGoalsAgainst} away={as.data.avgGoalsAgainst} format={(n) => fmtNum(n, 2)} higherIsBetter={false} />
                <MirrorRow label="Finalizações por jogo" home={hs.data.avgShots} away={as.data.avgShots} format={(n) => fmtNum(n, 1)} />
                <MirrorRow label="Escanteios por jogo" home={hs.data.avgCornersFor} away={as.data.avgCornersFor} format={(n) => fmtNum(n, 1)} />
                <MirrorRow label="Posse de bola" home={hs.data.avgPossession === null ? null : hs.data.avgPossession / 100} away={as.data.avgPossession === null ? null : as.data.avgPossession / 100} format={(n) => fmtPct(n)} note={comp?.coverage.possession ? undefined : "sem dados nesta competição"} />
                <MirrorRow label="xG por jogo" home={hs.data.avgXg} away={as.data.avgXg} format={(n) => fmtNum(n, 2)} note={comp?.coverage.xg ? undefined : "sem dados nesta competição"} />
              </div>
            ) : null}
          </Panel>
        </div>

        <div className="flex flex-col gap-5">
          {finished && p && (
            <Panel title="Projeção e resultado">
              <dl className="flex flex-col gap-2.5 text-[13.5px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-subtle">Mais provável antes do jogo</dt>
                  <dd className="text-right font-medium text-ink">{outcomeName(predicted)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-subtle">Resultado</dt>
                  <dd className="num text-right font-medium text-ink">
                    {match.score!.home}–{match.score!.away}, {outcomeName(actual)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-subtle">Chance dada ao resultado</dt>
                  <dd className="num text-right font-medium text-ink">{fmtPct(p.outcome[actual as "home" | "draw" | "away"])}</dd>
                </div>
                <div className={cn("mt-1 rounded-md px-3 py-2 text-[13px] font-medium", predicted === actual ? "bg-brand-soft text-brand" : "bg-raised text-subtle")}>
                  {predicted === actual ? "O modelo acertou o resultado mais provável." : "O resultado não foi o mais provável para o modelo."}
                </div>
              </dl>
            </Panel>
          )}
          <Panel title="Na classificação" bodyClassName="p-0">
            {table.isPending ? (
              <Loading rows={2} className="p-4" />
            ) : (
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="text-xs text-faint">
                    <th className="px-4 py-2 text-left font-normal">Clube</th>
                    <th className="px-2 py-2 text-right font-normal">Pos.</th>
                    <th className="px-2 py-2 text-right font-normal">Pts</th>
                    <th className="px-4 py-2 text-right font-normal">J</th>
                  </tr>
                </thead>
                <tbody>
                  {[home, away].map((t) => {
                    const r = t ? pos(t.id) : undefined;
                    return (
                      <tr key={t?.id} className="border-t border-rule">
                        <td className="px-4 py-2.5 font-medium text-ink">{t?.shortName}</td>
                        <td className="num px-2 py-2.5 text-right text-ink">{r ? `${r.position}º` : "—"}</td>
                        <td className="num px-2 py-2.5 text-right text-ink">{fmtInt(r?.points)}</td>
                        <td className="num px-4 py-2.5 text-right text-subtle">{fmtInt(r?.played)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Panel>
          <Panel title="Ficha do jogo">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
              <dt className="text-faint">Competição</dt>
              <dd className="text-right text-ink">{comp?.name}</dd>
              <dt className="text-faint">Temporada</dt>
              <dd className="text-right text-ink">{match.season}</dd>
              {match.round && (
                <>
                  <dt className="text-faint">Rodada</dt>
                  <dd className="num text-right text-ink">{match.round}</dd>
                </>
              )}
              {(match.venue || home?.stadium) && (
                <>
                  <dt className="text-faint">{match.venue ? "Estádio" : "Estádio do mandante"}</dt>
                  <dd className="text-right text-ink">{match.venue || home?.stadium}</dd>
                </>
              )}
              {home?.capacity && (
                <>
                  <dt className="text-faint">Capacidade</dt>
                  <dd className="num text-right text-ink">{fmtInt(home.capacity)}</dd>
                </>
              )}
              <dt className="text-faint">Horário</dt>
              <dd className="num text-right text-ink">{fmtTime(match.kickoff)} (Brasília)</dd>
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
