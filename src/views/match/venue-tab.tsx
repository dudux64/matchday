"use client";

import { Loading, Panel } from "@/components/md/blocks";
import type { TeamStatistics } from "@/lib/contracts";
import { fmtNum, fmtPct } from "@/lib/format";
import { useTeamStats } from "@/lib/queries";
import type { MatchCtx } from "./context";
import { MirrorRow } from "./shared";

type Row = { label: string; get: (s: TeamStatistics) => number | null; fmt: (n: number) => string; better?: boolean };
const ROWS: Row[] = [
  { label: "Aproveitamento", get: (s) => s.pointsPct, fmt: (n) => fmtPct(n) },
  { label: "Gols marcados por jogo", get: (s) => s.avgGoalsFor, fmt: (n) => fmtNum(n, 2) },
  { label: "Gols sofridos por jogo", get: (s) => s.avgGoalsAgainst, fmt: (n) => fmtNum(n, 2), better: false },
  { label: "Jogos sem sofrer gols", get: (s) => s.cleanSheetPct, fmt: (n) => fmtPct(n) },
  { label: "Ambos marcam", get: (s) => s.bttsPct, fmt: (n) => fmtPct(n) },
  { label: "Mais de 2,5 gols", get: (s) => s.over25Pct, fmt: (n) => fmtPct(n) },
  { label: "Escanteios a favor por jogo", get: (s) => s.avgCornersFor, fmt: (n) => fmtNum(n, 1) },
];

export function VenueTab({ match, home, away }: MatchCtx) {
  const hHome = useTeamStats(match.homeTeamId, { scope: "home", before: match.kickoff });
  const aAway = useTeamStats(match.awayTeamId, { scope: "away", before: match.kickoff });
  const hAll = useTeamStats(match.homeTeamId, { scope: "overall", before: match.kickoff });
  const aAll = useTeamStats(match.awayTeamId, { scope: "overall", before: match.kickoff });
  const loading = hHome.isPending || aAway.isPending || hAll.isPending || aAll.isPending;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Panel title={`${home?.shortName} em casa × ${away?.shortName} fora`} aside={hHome.data && aAway.data && <span className="num">{hHome.data.sampleSize} e {aAway.data.sampleSize} jogos</span>}>
        {loading ? (
          <Loading rows={7} />
        ) : (
          <div className="divide-y divide-rule">
            <div className="flex justify-between pb-2 text-xs font-medium">
              <span className="text-brand">{home?.shortName} · casa</span>
              <span className="text-info">{away?.shortName} · fora</span>
            </div>
            {ROWS.map((r) => (
              <MirrorRow key={r.label} label={r.label} home={r.get(hHome.data!)} away={r.get(aAway.data!)} format={r.fmt} higherIsBetter={r.better ?? true} />
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Mando de campo muda o time?" bodyClassName="p-0">
        {loading ? (
          <Loading rows={6} className="p-4" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-[13px]">
              <thead>
                <tr className="text-xs text-faint">
                  <th className="px-4 py-2 text-left font-normal" scope="col"></th>
                  <th className="px-3 py-2 text-right font-normal" scope="col">{home?.shortName} geral</th>
                  <th className="px-3 py-2 text-right font-normal" scope="col">em casa</th>
                  <th className="px-3 py-2 text-right font-normal" scope="col">{away?.shortName} geral</th>
                  <th className="px-4 py-2 text-right font-normal" scope="col">fora</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-rule">
                  <th scope="row" className="px-4 py-2.5 text-left font-normal text-subtle">V-E-D</th>
                  <td className="num px-3 py-2.5 text-right text-subtle">{hAll.data!.wins}-{hAll.data!.draws}-{hAll.data!.losses}</td>
                  <td className="num px-3 py-2.5 text-right font-medium text-ink">{hHome.data!.wins}-{hHome.data!.draws}-{hHome.data!.losses}</td>
                  <td className="num px-3 py-2.5 text-right text-subtle">{aAll.data!.wins}-{aAll.data!.draws}-{aAll.data!.losses}</td>
                  <td className="num px-4 py-2.5 text-right font-medium text-ink">{aAway.data!.wins}-{aAway.data!.draws}-{aAway.data!.losses}</td>
                </tr>
                {ROWS.filter((r) => [hAll.data!, hHome.data!, aAll.data!, aAway.data!].some((s) => r.get(s) !== null)).map((r) => (
                  <tr key={r.label} className="border-t border-rule">
                    <th scope="row" className="px-4 py-2.5 text-left font-normal text-subtle">{r.label}</th>
                    {[hAll.data!, hHome.data!, aAll.data!, aAway.data!].map((s, i) => {
                      const v = r.get(s);
                      return (
                        <td key={i} className={`num px-3 py-2.5 text-right ${i % 2 ? "font-medium text-ink" : "text-subtle"} ${i === 3 ? "pr-4" : ""}`}>
                          {v === null ? "—" : r.fmt(v)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
