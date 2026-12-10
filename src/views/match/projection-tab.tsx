"use client";

import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Loading, Panel } from "@/components/md/blocks";
import { OutcomeBar } from "@/components/md/football";
import { fmtNum, fmtPct } from "@/lib/format";
import { useTeamStats } from "@/lib/queries";
import { cn } from "cn";
import type { MatchCtx } from "./context";
import { Kind, usePrefersReducedMotion } from "./shared";

function ScoreMatrix({ matrix, actual, homeName, awayName }: { matrix: number[][]; actual: { home: number; away: number } | null; homeName: string; awayName: string }) {
  const max = Math.max(...matrix.flat());
  return (
    <div className="overflow-x-auto">
      <table className="mx-auto border-separate border-spacing-[3px] text-[12px]">
        <caption className="sr-only">Probabilidade de cada placar. Linhas: gols do {homeName}. Colunas: gols do {awayName}.</caption>
        <thead>
          <tr>
            <th className="text-[10.5px] font-normal text-faint" scope="col">
              <span className="sr-only">Gols</span>
            </th>
            {matrix[0].map((_, j) => (
              <th key={j} scope="col" className="num w-11 pb-1 text-center text-[11px] font-medium text-info">
                {j === 5 ? "5" : j}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => (
            <tr key={i}>
              <th scope="row" className="num pr-1.5 text-right text-[11px] font-medium text-brand">{i}</th>
              {row.map((p, j) => {
                const isActual = actual && actual.home === i && actual.away === j;
                const t = p / max;
                return (
                  <td
                    key={j}
                    className={cn("num h-9 w-11 rounded-[4px] text-center font-medium", isActual && "outline-2 outline-offset-1 outline-ink")}
                    style={{
                      background: `color-mix(in oklch, var(--color-brand) ${Math.round(6 + t * 80)}%, var(--color-raised))`,
                      color: t > 0.55 ? "var(--color-ground)" : "var(--color-ink)",
                    }}
                    title={`${homeName} ${i} × ${j} ${awayName}: ${fmtPct(p, 1)}`}
                  >
                    {p >= 0.005 ? Math.round(p * 100) : "·"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-center text-[11px] text-faint">
        Linhas: gols do <span className="font-medium text-brand">{homeName}</span> · colunas: gols do <span className="font-medium text-info">{awayName}</span> · valores em %
        {actual && " · contorno: placar final"}
      </p>
    </div>
  );
}

function Market({ label, est, obs }: { label: string; est: number; obs: number | null }) {
  return (
    <tr className="border-t border-rule">
      <th scope="row" className="py-2.5 pr-3 text-left text-[13px] font-normal text-subtle">{label}</th>
      <td className="num py-2.5 pr-3 text-right text-[14px] font-semibold text-ink">{fmtPct(est)}</td>
      <td className="num py-2.5 text-right text-[13px] text-subtle">{fmtPct(obs)}</td>
    </tr>
  );
}

export function ProjectionTab({ match, home, away, comp, projection: p }: MatchCtx) {
  const reduced = usePrefersReducedMotion();
  const hs = useTeamStats(match.homeTeamId, { scope: "home", before: match.kickoff });
  const as = useTeamStats(match.awayTeamId, { scope: "away", before: match.kickoff });
  if (!p) return <Loading rows={8} />;

  const avg = (a: number | null | undefined, b: number | null | undefined) => (a === null || a === undefined || b === null || b === undefined ? null : (a + b) / 2);
  const dist = p.totalGoals.map((v, k) => ({ k: k === 6 ? "6+" : String(k), v, inside: k >= p.totalGoals80[0] && k <= p.totalGoals80[1] }));
  const finished = match.status === "finished" && match.score ? match.score : null;
  const hn = home?.shortName ?? "Mandante";
  const an = away?.shortName ?? "Visitante";

  return (
    <div className="flex flex-col gap-5">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel title="Resultado" aside={<Kind kind="estimado" />}>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { l: `Vitória ${hn}`, v: p.outcome.home, c: "text-brand" },
              { l: "Empate", v: p.outcome.draw, c: "text-subtle" },
              { l: `Vitória ${an}`, v: p.outcome.away, c: "text-info" },
            ].map((x) => (
              <div key={x.l}>
                <p className={cn("num text-[26px] font-semibold leading-8 tracking-[-0.02em]", x.c)}>{fmtPct(x.v)}</p>
                <p className="truncate text-xs text-faint">{x.l}</p>
              </div>
            ))}
          </div>
          <OutcomeBar outcome={p.outcome} size="lg" showValues={false} className="mt-4" />
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-rule pt-4 text-[13px]">
            <div>
              <dt className="text-xs text-faint">Gols esperados {hn}</dt>
              <dd className="num text-[18px] font-semibold text-ink">{fmtNum(p.expectedGoals.home, 2)}</dd>
            </div>
            <div className="text-right">
              <dt className="text-xs text-faint">Gols esperados {an}</dt>
              <dd className="num text-[18px] font-semibold text-ink">{fmtNum(p.expectedGoals.away, 2)}</dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Total de gols" aside={<span className="num">80% dos cenários: {p.totalGoals80[0]} a {p.totalGoals80[1]} gols</span>}>
          <div className="h-[188px]" role="img" aria-label={`Distribuição do total de gols. ${dist.map((d) => `${d.k} gols: ${fmtPct(d.v)}`).join("; ")}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dist} margin={{ top: 18, right: 4, bottom: 0, left: 4 }}>
                <XAxis dataKey="k" tickLine={false} axisLine={{ stroke: "var(--color-rule)" }} tick={{ fill: "var(--color-faint)", fontSize: 11 }} />
                <YAxis hide domain={[0, "dataMax"]} />
                <Tooltip
                  cursor={{ fill: "var(--color-raised)" }}
                  contentStyle={{ background: "var(--color-surface)", border: "1px solid var(--color-rule)", borderRadius: 6, fontSize: 12 }}
                  labelStyle={{ color: "var(--color-ink)" }}
                  formatter={(v) => [fmtPct(Number(v), 1), "Probabilidade"]}
                  labelFormatter={(l) => `${l} gols`}
                />
                <Bar dataKey="v" radius={[3, 3, 0, 0]} isAnimationActive={!reduced} animationDuration={600} label={{ position: "top", fill: "var(--color-subtle)", fontSize: 11, formatter: (v: unknown) => fmtPct(Number(v)) }}>
                  {dist.map((d) => (
                    <Cell key={d.k} fill={d.inside ? "var(--color-brand)" : "var(--color-control)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          {finished && (
            <p className="mt-2 text-xs text-subtle">
              Total no jogo: <span className="num font-medium text-ink">{finished.home + finished.away}</span>
            </p>
          )}
        </Panel>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Panel title="Placares" aside={<Kind kind="estimado" />}>
          <ScoreMatrix matrix={p.scoreMatrix} actual={finished} homeName={hn} awayName={an} />
        </Panel>
        <div className="flex flex-col gap-5">
          <Panel title="Mercados de gols" bodyClassName="pt-2">
            <table className="w-full">
              <thead>
                <tr className="text-xs text-faint">
                  <th className="pb-2 text-left font-normal" scope="col"></th>
                  <th className="pb-2 text-right font-normal" scope="col">
                    <Kind kind="estimado" />
                  </th>
                  <th className="pb-2 text-right font-normal" scope="col">
                    <span title="Média entre o mandante em casa e o visitante fora">
                      <Kind kind="observado" />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <Market label="Mais de 1,5 gols" est={p.over15} obs={avg(hs.data?.over15Pct, as.data?.over15Pct)} />
                <Market label="Mais de 2,5 gols" est={p.over25} obs={avg(hs.data?.over25Pct, as.data?.over25Pct)} />
                <Market label="Mais de 3,5 gols" est={p.over35} obs={avg(hs.data?.over35Pct, as.data?.over35Pct)} />
                <Market label="Ambos marcam" est={p.btts} obs={avg(hs.data?.bttsPct, as.data?.bttsPct)} />
              </tbody>
            </table>
            <p className="mt-2 text-[11.5px] text-faint">Observado: média entre os jogos do {hn} em casa e do {an} fora nesta temporada.</p>
          </Panel>
          {p.expectedCorners && p.expectedCards && (
          <Panel title="Escanteios e cartões" aside={<Kind kind="observado" />}>
            {(
              <dl className="grid grid-cols-2 gap-4 text-[13px]">
                <div>
                  <dt className="text-xs text-faint">Escanteios por jogo</dt>
                  <dd className="num mt-0.5 text-ink">
                    <span className="text-[18px] font-semibold">{fmtNum(p.expectedCorners.home + p.expectedCorners.away, 1)}</span>
                    <span className="ml-2 text-xs text-subtle">
                      {fmtNum(p.expectedCorners.home, 1)} + {fmtNum(p.expectedCorners.away, 1)}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-faint">Cartões por jogo</dt>
                  <dd className="num mt-0.5 text-ink">
                    <span className="text-[18px] font-semibold">{fmtNum(p.expectedCards.home + p.expectedCards.away, 1)}</span>
                    <span className="ml-2 text-xs text-subtle">
                      {fmtNum(p.expectedCards.home, 1)} + {fmtNum(p.expectedCards.away, 1)}
                    </span>
                  </dd>
                </div>
                <p className="col-span-2 text-[11.5px] text-faint">Soma das médias recentes de cada time. Não é saída do modelo de gols.</p>
              </dl>
            )}
          </Panel>
          )}
        </div>
      </div>

      <Panel title="Como esta projeção foi feita">
        <div className="grid gap-5 text-[13.5px] leading-6 text-subtle md:grid-cols-2">
          <div className="flex flex-col gap-2">
            {p.method === "poisson-elo" ? (
              <p>
                Média de dois modelos. O de Poisson estima a força de ataque e de defesa de cada time com os jogos da competição antes do início da partida, comparando com a
                média da liga em casa e fora. O Elo dá a cada time uma nota que sobe e desce a cada resultado. A projeção é congelada antes do apito
                {p.retroactive ? "; esta foi recalculada depois, só com jogos anteriores ao início da partida (retroativa)" : ""}.
              </p>
            ) : (
              <p>
                Modelo de Poisson independente. Para cada time, estimamos a força de ataque e de defesa a partir dos últimos 20 jogos da competição antes do início da
                partida, comparando com a média da liga em casa e fora. Os gols esperados saem do produto dessas forças.
              </p>
            )}
            <p>
              Base: <span className="num font-medium text-ink">{p.basedOnMatches.home}</span> jogos do {hn} e <span className="num font-medium text-ink">{p.basedOnMatches.away}</span> do {an}.
              Confiança <span className="font-medium text-ink">{p.confidence}</span>.
              {!comp?.coverage.xg && " Sem xG nesta competição."}
            </p>
          </div>
          <div>
            <p className="mb-1.5 font-medium text-ink">Limitações</p>
            <ul className="flex list-disc flex-col gap-1 pl-4 marker:text-faint">
              {p.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </div>
        </div>
      </Panel>
    </div>
  );
}
