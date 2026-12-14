"use client";

import Link from "next/link";
import { useState } from "react";
import { Crest } from "@/components/crest";
import { Loading, Panel, Segmented } from "@/components/md/blocks";
import { FormStrip } from "@/components/md/football";
import type { Match, Team } from "@/lib/contracts";
import { formOf, resultLetter } from "@/lib/football";
import { fmtPct, fmtShortNumeric } from "@/lib/format";
import { useTeamMap, useTeamMatches, useTeamStats } from "@/lib/queries";
import { cn } from "cn";
import type { MatchCtx } from "./context";

function TeamForm({ team, before, n }: { team?: Team; before: string; n: number }) {
  const stats = useTeamStats(team?.id, { scope: "overall", last: n, before, season: "all" });
  const ms = useTeamMatches(team?.id, { before, limit: n, status: "finished" });
  const teams = useTeamMap();
  const s = stats.data;
  return (
    <Panel title={team?.shortName} aside={ms.data && <FormStrip results={formOf(ms.data, team!.id).slice(0, 5)} size="sm" />} bodyClassName="p-0">
      {stats.isPending || ms.isPending ? (
        <Loading rows={5} className="p-4" />
      ) : s ? (
        <>
          <dl className="grid grid-cols-4 border-b border-rule">
            {[
              { l: "V-E-D", v: `${s.wins}-${s.draws}-${s.losses}` },
              { l: "Gols", v: `${s.goalsFor}:${s.goalsAgainst}` },
              { l: "Aproveit.", v: fmtPct(s.pointsPct) },
              { l: "Pontos", v: `${s.points}/${s.sampleSize * 3}` },
            ].map((x, i) => (
              <div key={x.l} className={cn("px-4 py-3", i > 0 && "border-l border-rule")}>
                <dt className="text-[11px] text-faint">{x.l}</dt>
                <dd className="num mt-0.5 text-[16px] font-semibold text-ink">{x.v}</dd>
              </div>
            ))}
          </dl>
          <ul className="divide-y divide-rule">
            {ms.data?.map((m: Match) => {
              const home = m.homeTeamId === team!.id;
              const opp = teams.get(home ? m.awayTeamId : m.homeTeamId);
              const r = resultLetter(m, team!.id);
              return (
                <li key={m.id}>
                  <Link href={`/partida/${m.id}`} className="flex items-center gap-3 px-4 py-2 text-[13px] transition-colors hover:bg-raised/60">
                    <span className="num w-[62px] shrink-0 text-faint">{fmtShortNumeric(m.kickoff)}</span>
                    <span className="w-5 shrink-0 text-center text-[11px] font-medium text-faint" title={home ? "Em casa" : "Fora"}>
                      {home ? "C" : "F"}
                    </span>
                    {opp && <Crest crest={opp.crest} size={16} />}
                    <span className="min-w-0 flex-1 truncate text-ink">{opp?.shortName}</span>
                    <span className="num font-medium text-ink">
                      {home ? m.score?.home : m.score?.away}–{home ? m.score?.away : m.score?.home}
                    </span>
                    {r && <FormStrip results={[r]} size="sm" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </Panel>
  );
}

export function FormTab({ match, home, away }: MatchCtx) {
  const [n, setN] = useState<"5" | "10">("5");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-subtle">Jogos anteriores a esta partida, de todas as competições acompanhadas. C = em casa, F = fora.</p>
        <Segmented label="Quantidade de jogos" value={n} onChange={setN} options={[{ value: "5", label: "Últimos 5" }, { value: "10", label: "Últimos 10" }]} />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <TeamForm team={home} before={match.kickoff} n={Number(n)} />
        <TeamForm team={away} before={match.kickoff} n={Number(n)} />
      </div>
    </div>
  );
}
